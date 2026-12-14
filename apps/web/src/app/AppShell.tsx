import { useEffect } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { Sidebar } from "../components/Sidebar";

const MODULE_COLORS: Record<string, string> = {
  "/dashboard": "var(--wealth)",
  "/wealth": "var(--wealth)",
  "/fitness": "var(--fitness)",
  "/habits": "var(--habits)",
  "/goals": "var(--goals)",
  "/travel": "var(--travel)",
};

export function AppShell() {
  const { pathname } = useLocation();
  useEffect(() => {
    const color = MODULE_COLORS[pathname] ?? "var(--wealth)";
    document.documentElement.style.setProperty("--mc", color);
  }, [pathname]);

  return (
    <div className="app-shell">
      <Sidebar />
      <main className="app-main">
        <Outlet />
      </main>
    </div>
  );
}
