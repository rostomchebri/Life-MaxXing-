import { Resend } from "resend";
import { emailSchema } from "@life-maxxing/shared";
import { env } from "../env.js";

export interface SendEmailInput {
  to: string;
  subject: string;
  html: string;
  text?: string;
  replyTo?: string;
}

export class EmailNotConfiguredError extends Error {
  constructor() {
    super("Email is not configured: set RESEND_API_KEY");
    this.name = "EmailNotConfiguredError";
  }
}

export class EmailSendError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "EmailSendError";
  }
}

export type EmailTransport = (input: SendEmailInput) => Promise<{ id: string }>;

// Test-only seams. Automated tests inject a transport so the suite never makes
// a real network request, and can simulate a missing API key/keyword.
let transportOverride: EmailTransport | null = null;
let configuredOverride: boolean | null = null;

export function setEmailTransportForTests(transport: EmailTransport | null): void {
  assertTestEnvironment();
  transportOverride = transport;
}

export function setEmailConfiguredForTests(configured: boolean | null): void {
  assertTestEnvironment();
  configuredOverride = configured;
}

export function resetEmailTestOverrides(): void {
  assertTestEnvironment();
  transportOverride = null;
  configuredOverride = null;
}

function assertTestEnvironment(): void {
  // Read process.env rather than the parsed env object: the test harness sets
  // NODE_ENV when it builds the app, after modules have been imported.
  if (process.env.NODE_ENV !== "test") {
    throw new Error("Email test overrides are only available when NODE_ENV=test");
  }
}

// The SDK client is created once per process and reused across sends.
let client: Resend | null = null;

function getClient(): Resend {
  if (!isEmailConfigured() || !env.RESEND_API_KEY) {
    throw new EmailNotConfiguredError();
  }
  client ??= new Resend(
    env.RESEND_API_KEY,
    env.RESEND_BASE_URL ? { baseUrl: env.RESEND_BASE_URL } : undefined,
  );
  return client;
}

const RESEND_KEY_PLACEHOLDERS = new Set([
  "re_replace_with_your_api_key",
  "your_resend_api_key",
  "re_your_api_key",
]);

function isPlaceholderApiKey(value: string): boolean {
  const normalized = value.trim().toLowerCase();
  return (
    RESEND_KEY_PLACEHOLDERS.has(normalized) ||
    normalized.includes("replace_with_your") ||
    normalized.includes("your_resend_api_key")
  );
}

export function isEmailConfigured(): boolean {
  if (configuredOverride !== null) return configuredOverride;
  const key = env.RESEND_API_KEY;
  if (!key) return false;
  return !isPlaceholderApiKey(key);
}

export function getEmailConfigurationStatus(): {
  configured: boolean;
  reason?: "missing_api_key" | "placeholder_api_key";
} {
  if (configuredOverride !== null) {
    return { configured: configuredOverride };
  }
  const key = env.RESEND_API_KEY;
  if (!key) return { configured: false, reason: "missing_api_key" };
  if (isPlaceholderApiKey(key)) {
    return { configured: false, reason: "placeholder_api_key" };
  }
  return { configured: true };
}

/** Log a provider failure without dumping the message body (which contains the code). */
function safeErrorDetail(error: unknown): { name: string; message: string } {
  if (error instanceof Error) {
    return { name: error.name, message: error.message };
  }
  return { name: "UnknownError", message: "Unknown email error" };
}

export async function sendEmail(input: SendEmailInput): Promise<{ id: string }> {
  // Validate before hitting the network so bad recipients fail fast with a
  // clear Zod error rather than an opaque provider rejection.
  const to = emailSchema.parse(input.to);

  if (transportOverride) {
    return transportOverride(input);
  }

  const resend = getClient();
  const message = {
    from: env.EMAIL_FROM,
    to,
    subject: input.subject,
    html: input.html,
    ...(input.text !== undefined ? { text: input.text } : {}),
    ...(input.replyTo !== undefined ? { replyTo: input.replyTo } : {}),
  };

  let response: Awaited<ReturnType<Resend["emails"]["send"]>>;
  try {
    response = await resend.emails.send(message);
  } catch (error) {
    // Network failures and unexpected SDK errors reject instead of returning
    // an `error` field. Never log the message body: it contains the code.
    console.error("[email] Resend request failed", safeErrorDetail(error));
    throw new EmailSendError("Failed to send email", { cause: error });
  }

  if (response.error) {
    // Resend reports API-level problems (invalid key, unverified domain,
    // rate limits) in `error`. Log only safe metadata.
    console.error("[email] Resend rejected the message", safeErrorDetail(response.error));
    throw new EmailSendError(response.error.message || "Resend rejected the message", {
      cause: response.error,
    });
  }

  if (!response.data) {
    throw new EmailSendError("Resend returned no data");
  }

  return response.data;
}
