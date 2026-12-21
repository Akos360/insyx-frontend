import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { LuX } from "react-icons/lu";
import { ACTION_TOAST_MS, ToastContext, type ToastAction, type ToastTone } from "./toast-context";
import "./toast.css";

const DISMISS_MS = 4000;

type Toast = { id: number; message: string; tone: ToastTone; action?: ToastAction };

// One toast at a time: a newer message replaces the current one.
export function ToastProvider({ children }: PropsWithChildren) {
  const [toast, setToast] = useState<Toast | null>(null);

  const show = useCallback((message: string, options?: { tone?: ToastTone; action?: ToastAction }) => {
    setToast({ id: Date.now(), message, tone: options?.tone ?? "success", action: options?.action });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), toast.action ? ACTION_TOAST_MS : DISMISS_MS);
    return () => clearTimeout(timer);
  }, [toast]);

  const value = useMemo(() => ({ show }), [show]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      {/* The live region stays mounted so screen readers announce each new message. */}
      <div className="toastRegion" aria-live="polite" role="status">
        {toast && (
          <div key={toast.id} className={`toast toast-${toast.tone}`}>
            <span className="toastText">{toast.message}</span>
            {toast.action && (
              <button
                type="button"
                className="toastAction"
                onClick={() => {
                  toast.action!.onClick();
                  setToast(null);
                }}
              >
                {toast.action.label}
              </button>
            )}
            <button type="button" className="toastClose" aria-label="Dismiss" onClick={() => setToast(null)}>
              <LuX aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
