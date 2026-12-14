import React from "react";
import ReactDOM from "react-dom/client";
import { MutationCache, QueryCache, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter } from "react-router-dom";
import { App } from "./app/App";
import { ToastProvider, useToast } from "./app/ToastProvider";
import { ApiError } from "./lib/api-client";
import { AuthProvider } from "./lib/auth";
import { I18nProvider, useT } from "./lib/i18n";
import { ThemeProvider } from "./lib/theme";
import "./styles/global.css";
import "./styles/app-shell.css";
import "./styles/glass.css";
import "./styles/dashboard.css";
import "./styles/auth.css";
import "./styles/preferences.css";
import "./styles/landing.css";

function errorMessage(error: unknown, fallback: string) {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error) return error.message;
  return fallback;
}

function AppProviders() {
  const toast = useToast();
  const t = useT();
  const tRef = React.useRef(t);
  tRef.current = t;
  const [queryClient] = React.useState(
    () =>
      new QueryClient({
        queryCache: new QueryCache({
          onError: (error) => {
            // Keep query errors non-intrusive; pages show inline states.
            console.warn("Query error", error);
          },
        }),
        mutationCache: new MutationCache({
          onError: (error) => {
            toast.error(tRef.current("Request failed"), errorMessage(error, tRef.current("Something went wrong")));
          },
        }),
      }),
  );

  return (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </QueryClientProvider>
  );
}

ReactDOM.createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <ToastProvider>
      <I18nProvider>
        <ThemeProvider>
          <AppProviders />
        </ThemeProvider>
      </I18nProvider>
    </ToastProvider>
  </React.StrictMode>,
);
