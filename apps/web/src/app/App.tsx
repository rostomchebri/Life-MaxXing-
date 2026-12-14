import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { tr } from "../lib/i18n";
import type { PropsWithChildren } from "react";
import { useAuth } from "../lib/auth";
import { AppShell } from "./AppShell";
import { LoginPage, RegisterPage, VerifyEmailPage } from "./AuthPages";
import { LandingPage } from "./LandingPage";
import { DashboardPage } from "../dashboard/DashboardPage";
import { modules } from "../modules";
import { Logo } from "../components/Logo";
import { PreferencesPill } from "../components/PreferencesPill";

function ProtectedRoute({ children }: PropsWithChildren) {
  const { user, loading } = useAuth();
  const location = useLocation();
  if (loading) {
    return (
      <div className="auth-shell">
        <Logo size={28} withWordmark={false} />
        <span className="sr-only">{tr("Loading...")}</span>
      </div>
    );
  }
  if (!user) {
    return <Navigate to="/login" replace state={{ from: location.pathname }} />;
  }
  return <>{children}</>;
}

export function App() {
  return (
    <>
      <PreferencesPill />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/verify-email" element={<VerifyEmailPage />} />
        <Route
          element={
            <ProtectedRoute>
              <AppShell />
            </ProtectedRoute>
          }
        >
          <Route path="/dashboard" element={<DashboardPage />} />
          {modules.map((m) => (
            <Route key={m.id} path={m.path.slice(1)} element={<m.page />} />
          ))}
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </>
  );
}
