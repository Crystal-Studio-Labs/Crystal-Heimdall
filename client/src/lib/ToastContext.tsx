import React, { createContext, useContext, useState, useCallback } from "react";
import { CheckCircle2, AlertCircle, Info, X } from "lucide-react";

export type ToastType = "success" | "error" | "info";

export interface ToastItem {
  id: string;
  message: string;
  type: ToastType;
}

interface ToastContextValue {
  showToast: (message: string, type?: ToastType) => void;
  success: (message: string) => void;
  error: (message: string) => void;
  info: (message: string) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const removeToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const showToast = useCallback((message: string, type: ToastType = "info") => {
    const id = Math.random().toString(36).substring(2, 9);
    setToasts((prev) => [...prev, { id, message, type }]);

    setTimeout(() => {
      removeToast(id);
    }, 3800);
  }, [removeToast]);

  const success = useCallback((message: string) => showToast(message, "success"), [showToast]);
  const error = useCallback((message: string) => showToast(message, "error"), [showToast]);
  const info = useCallback((message: string) => showToast(message, "info"), [showToast]);

  return (
    <ToastContext.Provider value={{ showToast, success, error, info }}>
      {children}
      {/* Dynamic-Island-Style Frosted Toast Container */}
      <div className="fixed bottom-20 md:bottom-6 left-1/2 -translate-x-1/2 md:left-auto md:right-6 md:translate-x-0 z-[100] flex flex-col items-center md:items-end gap-2.5 pointer-events-none max-w-sm w-full px-4 md:px-0">
        {toasts.map((toast) => {
          const isSuccess = toast.type === "success";
          const isError = toast.type === "error";

          return (
            <div
              key={toast.id}
              role={isError ? "alert" : "status"}
              className={`pointer-events-auto pl-3.5 pr-2.5 py-2.5 rounded-3xl backdrop-blur-2xl border flex items-center justify-between gap-3 text-sm font-sans max-w-full shadow-[inset_0_1px_0_var(--glass-highlight),var(--glass-shadow)] transition-all duration-300 ${
                isSuccess
                  ? "border-emerald-500/35 bg-emerald-50/90 text-emerald-950 dark:bg-[#081f18]/80 dark:text-emerald-100"
                  : isError
                  ? "border-rose-500/35 bg-rose-50/90 text-rose-950 dark:bg-[#230b14]/80 dark:text-rose-100"
                  : "border-cyan-500/35 bg-white/85 text-slate-900 dark:bg-[#0a1628]/80 dark:text-sky-100"
              }`}
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <span
                  className={`w-6 h-6 rounded-full flex items-center justify-center shrink-0 ${
                    isSuccess
                      ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                      : isError
                      ? "bg-rose-500/15 text-rose-600 dark:text-rose-400"
                      : "bg-cyan-500/15 text-cyan-600 dark:text-cyan-400"
                  }`}
                >
                  {isSuccess ? (
                    <CheckCircle2 className="w-4 h-4" />
                  ) : isError ? (
                    <AlertCircle className="w-4 h-4" />
                  ) : (
                    <Info className="w-4 h-4" />
                  )}
                </span>
                <span className="font-medium leading-snug break-words">{toast.message}</span>
              </div>

              <button
                onClick={() => removeToast(toast.id)}
                aria-label="Dismiss notification"
                className="w-6 h-6 rounded-full flex items-center justify-center hover:bg-black/5 dark:hover:bg-white/10 text-[var(--text-muted)] hover:text-[var(--text-primary)] transition shrink-0"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    return {
      showToast: (m: string) => alert(m),
      success: (m: string) => alert(m),
      error: (m: string) => alert(m),
      info: (m: string) => alert(m),
    };
  }
  return ctx;
}
