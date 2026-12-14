import { createContext, useContext, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { tr } from "./i18n";
import type { SessionUser } from "@life-maxxing/shared";
import { apiRequest, fetchCsrfToken, setCsrfToken } from "./api-client";

export type RegisterResult = {
  user: SessionUser;
  verificationRequired: true;
};

export type VerifyEmailResult = {
  verified: true;
  alreadyVerified: boolean;
};

type AuthContextValue = {
  user: SessionUser | null;
  loading: boolean;
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (email: string, password: string, name?: string) => Promise<RegisterResult>;
  verifyEmail: (email: string, code: string) => Promise<VerifyEmailResult>;
  resendVerification: (email: string) => Promise<void>;
  logout: () => Promise<void>;
};

async function requireCsrf(): Promise<string> {
  const csrf = await fetchCsrfToken();
  if (!csrf) {
    throw new Error(
      tr("Could not establish a secure session. Please refresh the page and try again."),
    );
  }
  return csrf;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: PropsWithChildren) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = async () => {
    await fetchCsrfToken();
    const res = await apiRequest<{ data: { user: SessionUser | null } }>("/api/v1/auth/session");
    setUser(res.data.user);
  };

  useEffect(() => {
    void (async () => {
      try {
        await refresh();
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      loading,
      refresh,
      login: async (email, password) => {
        await requireCsrf();
        const res = await apiRequest<{ data: { user: SessionUser } }>("/api/v1/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        setUser(res.data.user);
        await fetchCsrfToken();
      },
      register: async (email, password, name) => {
        await requireCsrf();
        const res = await apiRequest<{ data: RegisterResult }>("/api/v1/auth/register", {
          method: "POST",
          body: JSON.stringify({ email, password, ...(name ? { name } : {}) }),
        });
        // Registration deliberately does not authenticate the browser.
        setUser(null);
        await fetchCsrfToken();
        return res.data;
      },
      verifyEmail: async (email, code) => {
        await requireCsrf();
        const res = await apiRequest<{ data: VerifyEmailResult }>("/api/v1/auth/verify-email", {
          method: "POST",
          body: JSON.stringify({ email, code }),
        });
        await fetchCsrfToken();
        return res.data;
      },
      resendVerification: async (email) => {
        await requireCsrf();
        await apiRequest<{ data: { accepted: true } }>("/api/v1/auth/resend-verification", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        await fetchCsrfToken();
      },
      logout: async () => {
        await apiRequest<void>("/api/v1/auth/logout", { method: "POST" });
        setUser(null);
        setCsrfToken(null);
        await fetchCsrfToken();
      },
    }),
    [user, loading],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
