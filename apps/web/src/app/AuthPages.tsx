import {
  useEffect,
  useState,
  type FormEvent,
  type PropsWithChildren,
  type ReactNode,
} from "react";
import type { ZodIssue } from "zod";
import { registerSchema, verifyEmailSchema } from "@life-maxxing/shared";
import { tr } from "../lib/i18n";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useToast } from "./ToastProvider";
import { useAuth } from "../lib/auth";
import { ApiError } from "../lib/api-client";
import { Logo } from "../components/Logo";

type ErrorField = "email" | "password" | "code" | "form";

interface DisplayError {
  field: ErrorField;
  message: string;
}

type SubmissionError = {
  code?: string;
  message: string;
  fields?: Record<string, string[]>;
};

const RESEND_COOLDOWN_SECONDS = 60;

function sentence(text: string) {
  return /[.!?]$/.test(text) ? text : `${text}.`;
}

function fromZodIssues(issues: ZodIssue[]): SubmissionError {
  const fields: Record<string, string[]> = {};
  for (const issue of issues) {
    const key = issue.path.join(".") || "form";
    fields[key] = [...(fields[key] ?? []), issue.message];
  }
  return { message: tr("Invalid request data"), fields };
}

function apiErrorToSubmission(error: unknown, fallback: string): SubmissionError {
  if (error instanceof ApiError) {
    return {
      code: error.code,
      message: error.message,
      ...(error.fields ? { fields: error.fields } : {}),
    };
  }
  if (error instanceof TypeError) {
    return {
      message: tr("We could not reach the server. Check your connection and try again."),
    };
  }
  return {
    message: error instanceof Error ? error.message : fallback,
  };
}

/** Reword raw Zod messages into guidance a person can act on. */
function friendlyFieldMessage(field: ErrorField, raw: string): string {
  const lower = raw.toLowerCase();
  if (field === "email") {
    return lower.includes("invalid") || lower.includes("email")
      ? tr("Enter a valid email address, like name@example.com, and try again.")
      : raw;
  }
  if (field === "password") {
    if (lower.includes("at least 8"))
      return tr("Password must be at least 8 characters. Choose a longer password and try again.");
    if (lower.includes("at most 128"))
      return tr("Password must be 128 characters or fewer. Try a shorter password.");
    return raw;
  }
  if (field === "code") {
    return tr("Enter the 6-digit code from the email.");
  }
  if (lower.includes("at most 100")) return tr("Name must be 100 characters or fewer.");
  return raw;
}

/** Presentation-only mapping: keeps the API message but makes the next step clear. */
function describeError(error: SubmissionError): DisplayError {
  if (error.code === "EMAIL_NOT_CONFIGURED") {
    return {
      field: "form",
      message: tr(
        "Email delivery is not configured yet, so we cannot create accounts. Please contact support.",
      ),
    };
  }
  if (error.code === "EMAIL_DELIVERY_FAILED") {
    return {
      field: "form",
      message: tr(
        "We could not send the verification email. No account was created. Please try again in a moment.",
      ),
    };
  }
  if (error.code === "RATE_LIMITED") {
    return { field: "form", message: error.message };
  }
  if (error.code === "VERIFICATION_CODE_EXPIRED") {
    return {
      field: "code",
      message: tr("That code has expired. Request a new code and try again."),
    };
  }
  if (error.code === "TOO_MANY_VERIFICATION_ATTEMPTS") {
    return {
      field: "code",
      message: tr("Too many incorrect attempts. Request a new code and try again."),
    };
  }
  if (error.code === "INVALID_VERIFICATION_CODE") {
    return {
      field: "code",
      message: tr("That code is incorrect or no longer valid. Check your email and try again."),
    };
  }

  const text = error.message.trim();
  const lower = text.toLowerCase();

  // The API puts field-specific detail in `error.fields` while the top-level
  // message is deliberately generic ("Invalid request data"). Use the fields
  // so the user is told which input to correct instead of guessing.
  if (error.fields) {
    for (const field of ["email", "password", "code", "name"] as const) {
      const issue = error.fields[field]?.[0];
      if (issue) {
        const mapped: ErrorField = field === "name" ? "form" : field;
        return { field: mapped, message: friendlyFieldMessage(mapped, issue) };
      }
    }
  }

  if (lower.includes("credential") || lower.includes("invalid email or password")) {
    return {
      field: "form",
      message: tr("We couldn't sign you in. Check your email and password, then try again."),
    };
  }
  if (lower.includes("already") || lower.includes("in use")) {
    return {
      field: "email",
      message: tr("That email is already registered. Use another email or sign in instead."),
    };
  }
  if (lower.includes("password") || lower.includes("8 characters")) {
    return {
      field: "password",
      message: lower.includes("8")
        ? tr("Password must be at least 8 characters. Choose a longer password and try again.")
        : `${sentence(text)} Check your password and try again.`,
    };
  }
  if (lower.includes("email")) {
    return {
      field: "email",
      message: tr("Enter a valid email address, like name@example.com, and try again."),
    };
  }
  return {
    field: "form",
    message: `${sentence(text)} ${tr("Please check your details and try again.")}`,
  };
}

function InlineError({ id, children }: { id: string; children: string }) {
  return (
    <p id={id} className="auth-error" role="alert">
      {children}
    </p>
  );
}

function InlineNote({ id, children }: { id: string; children: ReactNode }) {
  return (
    <div id={id} className="auth-note" role="status">
      {children}
    </div>
  );
}

function dayOfYear(date = new Date()) {
  const start = new Date(date.getFullYear(), 0, 0);
  const diff = date.getTime() - start.getTime();
  return Math.floor(diff / 86400000);
}

function YearProgress() {
  const total = 365;
  const day = Math.min(total, Math.max(1, dayOfYear()));
  const pct = Math.round((day / total) * 100);
  const label = tr("Day {n} of 365").replace("{n}", String(day));
  return (
    <div className="auth-year" aria-label={tr("Year progress")}>
      <div className="auth-year__row">
        <span className="auth-year__label">{label}</span>
        <span className="auth-year__pct">{pct}%</span>
      </div>
      <div className="auth-year__track" role="progressbar" aria-valuenow={day} aria-valuemin={1} aria-valuemax={total} aria-valuetext={label}>
        <span className="auth-year__fill" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}

function AuthFrame({
  eyebrow,
  title,
  footer,
  children,
}: PropsWithChildren<{ eyebrow: string; title: string; footer: ReactNode }>) {
  return (
    <div className="auth-shell">
      <div className="auth-backdrop" aria-hidden="true">
        <span className="auth-orb auth-orb--wealth" />
        <span className="auth-orb auth-orb--goals" />
        <span className="auth-orb auth-orb--fitness" />
      </div>
      <main className="auth-card">
        <div className="auth-lockup">
          <Link to="/" className="auth-logo-link" aria-label={tr("Back to home")}>
            <Logo size={28} withWordmark />
          </Link>
        </div>
        <YearProgress />
        <div className="auth-intro">
          <p className="auth-eyebrow">{eyebrow}</p>
          <h1 className="auth-title">{title}</h1>
        </div>
        {children}
        <p className="auth-footer">{footer}</p>
      </main>
    </div>
  );
}

export function LoginPage() {
  const { user, login, resendVerification } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const state = (location.state as { from?: string; email?: string; verified?: boolean } | null) ?? null;
  const from = state?.from && state.from !== "/" ? state.from : "/dashboard";
  const [email, setEmail] = useState(state?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<SubmissionError | null>(null);
  const [unverifiedEmail, setUnverifiedEmail] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (user) return <Navigate to={from} replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);
    setUnverifiedEmail(null);
    setSubmitting(true);
    try {
      await login(email.trim(), password);
      toast.success(tr("Signed in"));
      navigate(from, { replace: true });
    } catch (err) {
      const submission = apiErrorToSubmission(err, tr("Unable to sign in"));
      if (submission.code === "EMAIL_NOT_VERIFIED") {
        // Checking the address only after a correct password means this notice
        // does not leak whether an arbitrary email is registered.
        setUnverifiedEmail(email.trim());
        setError(null);
      } else {
        setError(submission);
      }
    } finally {
      setSubmitting(false);
    }
  }

  const shown = error ? describeError(error) : null;
  const emailError = shown?.field === "email" ? shown.message : null;
  const passwordError = shown?.field === "password" ? shown.message : null;
  const formError = shown?.field === "form" ? shown.message : null;

  const sendAgain = async () => {
    if (!unverifiedEmail || resending || cooldown > 0) return;
    setResending(true);
    try {
      await resendVerification(unverifiedEmail);
      toast.success(tr("Verification email requested"));
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      const submission = apiErrorToSubmission(err, tr("Unable to resend the verification email"));
      setError(submission);
    } finally {
      setResending(false);
    }
  };
  return (
    <AuthFrame
      eyebrow={tr("Welcome back")}
      title={tr("Sign in")}
      footer={
        <>
          {tr("No account?")}{" "}
          <Link to="/register" className="auth-link">
            {tr("Create one")}
          </Link>
        </>
      }
    >
      {state?.verified ? (
        <InlineNote id="login-verified-note">
          {tr("Your email is verified. Sign in to continue.")}
        </InlineNote>
      ) : null}
      {unverifiedEmail ? (
        <div className="auth-note" role="status">
          <p className="auth-note__title">{tr("Verify your email to continue")}</p>
          <p className="auth-note__text">
            {tr("We sent a verification code to")} <strong>{unverifiedEmail}</strong>.
          </p>
          <div className="auth-note__actions">
            <Link
              to={`/verify-email?email=${encodeURIComponent(unverifiedEmail)}`}
              className="auth-link"
            >
              {tr("Enter verification code")}
            </Link>
            <button
              type="button"
              className="auth-link auth-link--button"
              onClick={sendAgain}
              disabled={resending || cooldown > 0}
            >
              {resending
                ? tr("Sending...")
                : cooldown > 0
                  ? `${tr("Resend in")} ${cooldown}s`
                  : tr("Resend code")}
            </button>
          </div>
        </div>
      ) : null}
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        <div className="auth-field">
          <label htmlFor="login-email" className="auth-label">
            {tr("Email")}
          </label>
          <input
            id="login-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="auth-input"
            autoComplete="email"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "login-email-error" : undefined}
          />
          {emailError ? <InlineError id="login-email-error">{emailError}</InlineError> : null}
        </div>
        <div className="auth-field">
          <label htmlFor="login-password" className="auth-label">
            {tr("Password")}
          </label>
          <input
            id="login-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
            className="auth-input"
            autoComplete="current-password"
            aria-invalid={passwordError ? true : undefined}
            aria-describedby={passwordError ? "login-password-error" : undefined}
          />
          {passwordError ? (
            <InlineError id="login-password-error">{passwordError}</InlineError>
          ) : null}
        </div>
        {formError ? <InlineError id="login-form-error">{formError}</InlineError> : null}
        <button type="submit" className="auth-submit" disabled={submitting || resending}>
          {submitting ? tr("Signing in...") : tr("Sign in")}
        </button>
      </form>
    </AuthFrame>
  );
}

export function RegisterPage() {
  const { user, register } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<SubmissionError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (user) return <Navigate to="/dashboard" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    // Validate with the same shared schema as the API before sending.
    const parsed = registerSchema.safeParse({
      email,
      password,
      ...(name.trim() ? { name } : {}),
    });
    if (!parsed.success) {
      setError(fromZodIssues(parsed.error.issues));
      return;
    }

    setSubmitting(true);
    try {
      await register(parsed.data.email, parsed.data.password, parsed.data.name);
      toast.success(tr("Account created. Check your email for the verification code."));
      navigate("/verify-email", { state: { email: parsed.data.email } });
    } catch (err) {
      setError(apiErrorToSubmission(err, tr("Unable to create account")));
    } finally {
      setSubmitting(false);
    }
  }

  const shown = error ? describeError(error) : null;
  const emailError = shown?.field === "email" ? shown.message : null;
  const passwordError = shown?.field === "password" ? shown.message : null;
  const formError = shown?.field === "form" ? shown.message : null;

  return (
    <AuthFrame
      eyebrow={tr("Get started")}
      title={tr("Create account")}
      footer={
        <>
          {tr("Already have an account?")}{" "}
          <Link to="/login" className="auth-link">
            {tr("Sign in")}
          </Link>
        </>
      }
    >
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        <div className="auth-field">
          <label htmlFor="register-name" className="auth-label">
            {tr("Name (optional)")}
          </label>
          <input
            id="register-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={100}
            className="auth-input"
            autoComplete="name"
          />
        </div>
        <div className="auth-field">
          <label htmlFor="register-email" className="auth-label">
            {tr("Email")}
          </label>
          <input
            id="register-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="auth-input"
            autoComplete="email"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "register-email-error" : undefined}
          />
          {emailError ? <InlineError id="register-email-error">{emailError}</InlineError> : null}
        </div>
        <div className="auth-field">
          <label htmlFor="register-password" className="auth-label">
            {tr("Password")}
          </label>
          <input
            id="register-password"
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            minLength={8}
            maxLength={128}
            required
            className="auth-input"
            autoComplete="new-password"
            aria-invalid={passwordError ? true : undefined}
            aria-describedby={passwordError ? "register-password-error" : undefined}
          />
          {passwordError ? (
            <InlineError id="register-password-error">{passwordError}</InlineError>
          ) : null}
          <p className="auth-hint">{tr("At least 8 characters.")}</p>
        </div>
        {formError ? <InlineError id="register-form-error">{formError}</InlineError> : null}
        <button type="submit" className="auth-submit" disabled={submitting}>
          {submitting ? tr("Creating...") : tr("Create account")}
        </button>
      </form>
    </AuthFrame>
  );
}

export function VerifyEmailPage() {
  const { user, verifyEmail, resendVerification } = useAuth();
  const toast = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const locationState =
    (location.state as { email?: string } | null) ??
    null;
  const queryEmail = new URLSearchParams(location.search).get("email") ?? "";
  const [email, setEmail] = useState(locationState?.email ?? queryEmail);
  const [code, setCode] = useState("");
  const [error, setError] = useState<SubmissionError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [resending, setResending] = useState(false);
  const [cooldown, setCooldown] = useState(0);

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = window.setInterval(() => {
      setCooldown((value) => Math.max(0, value - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [cooldown]);

  if (user) return <Navigate to="/dashboard" replace />;

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    if (submitting) return;
    setError(null);

    const parsed = verifyEmailSchema.safeParse({ email, code });
    if (!parsed.success) {
      setError(fromZodIssues(parsed.error.issues));
      return;
    }

    setSubmitting(true);
    try {
      const result = await verifyEmail(parsed.data.email, parsed.data.code);
      toast.success(
        result.alreadyVerified ? tr("Email already verified") : tr("Email verified"),
      );
      navigate("/login", {
        replace: true,
        state: { email: parsed.data.email, verified: true },
      });
    } catch (err) {
      setError(apiErrorToSubmission(err, tr("Unable to verify email")));
    } finally {
      setSubmitting(false);
    }
  }

  async function resend() {
    if (!email.trim() || resending || cooldown > 0) return;
    setResending(true);
    setError(null);
    try {
      await resendVerification(email.trim());
      toast.success(tr("Verification email requested"));
      setCooldown(RESEND_COOLDOWN_SECONDS);
    } catch (err) {
      setError(apiErrorToSubmission(err, tr("Unable to resend the verification email")));
    } finally {
      setResending(false);
    }
  }

  const shown = error ? describeError(error) : null;
  const emailError = shown?.field === "email" ? shown.message : null;
  const codeError = shown?.field === "code" ? shown.message : null;
  const formError = shown?.field === "form" ? shown.message : null;

  return (
    <AuthFrame
      eyebrow={tr("One last step")}
      title={tr("Verify your email")}
      footer={
        <>
          {tr("Already verified?")}{" "}
          <Link to="/login" className="auth-link">
            {tr("Sign in")}
          </Link>
        </>
      }
    >
      <InlineNote id="verify-email-note">
        {tr("Enter the 6-digit code we emailed you. It expires in 15 minutes.")}
      </InlineNote>
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        <div className="auth-field">
          <label htmlFor="verify-email" className="auth-label">
            {tr("Email")}
          </label>
          <input
            id="verify-email"
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            required
            className="auth-input"
            autoComplete="email"
            aria-invalid={emailError ? true : undefined}
            aria-describedby={emailError ? "verify-email-error" : undefined}
          />
          {emailError ? <InlineError id="verify-email-error">{emailError}</InlineError> : null}
        </div>
        <div className="auth-field">
          <label htmlFor="verify-code" className="auth-label">
            {tr("Verification code")}
          </label>
          <input
            id="verify-code"
            value={code}
            onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
            inputMode="numeric"
            pattern="[0-9]{6}"
            maxLength={6}
            required
            className="auth-input auth-input--code"
            autoComplete="one-time-code"
            aria-invalid={codeError ? true : undefined}
            aria-describedby={codeError ? "verify-code-error" : undefined}
            placeholder="000000"
          />
          {codeError ? <InlineError id="verify-code-error">{codeError}</InlineError> : null}
        </div>
        {formError ? <InlineError id="verify-form-error">{formError}</InlineError> : null}
        <button type="submit" className="auth-submit" disabled={submitting || resending}>
          {submitting ? tr("Verifying...") : tr("Verify email")}
        </button>
        <button
          type="button"
          className="auth-secondary"
          onClick={resend}
          disabled={resending || cooldown > 0 || !email.trim()}
        >
          {resending
            ? tr("Sending...")
            : cooldown > 0
              ? `${tr("Resend code in")} ${cooldown}s`
              : tr("Resend verification code")}
        </button>
      </form>
    </AuthFrame>
  );
}
