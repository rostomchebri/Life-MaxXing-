import { createContext, useCallback, useContext, useMemo, useState, type PropsWithChildren } from "react";
import { Toast } from "@life-maxxing/ui";

type ToastTone = "default" | "success" | "error";
type ToastItem = { id: number; title: string; description?: string; tone: ToastTone };

type ToastApi = {
  show: (toast: { title: string; description?: string; tone?: ToastTone }) => void;
  success: (title: string, description?: string) => void;
  error: (title: string, description?: string) => void;
};

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: PropsWithChildren) {
  const [items, setItems] = useState<ToastItem[]>([]);

  const remove = useCallback((id: number) => {
    setItems((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const show = useCallback((toast: { title: string; description?: string; tone?: ToastTone }) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    const item: ToastItem = { id, title: toast.title, tone: toast.tone ?? "default", ...(toast.description ? { description: toast.description } : {}) };
    setItems((prev) => [...prev, item]);
    window.setTimeout(() => remove(id), 4000);
  }, [remove]);

  const value = useMemo<ToastApi>(() => ({
    show,
    success: (title, description) => show({ title, tone: "success", ...(description ? { description } : {}) }),
    error: (title, description) => show({ title, tone: "error", ...(description ? { description } : {}) }),
  }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="fixed bottom-4 right-4 z-50 flex w-[min(92vw,360px)] flex-col gap-2" aria-live="polite" aria-atomic="true">
        {items.map((t) => (
          <Toast key={t.id} title={t.title} {...(t.description ? { description: t.description } : {})} tone={t.tone} />
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
