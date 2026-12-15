import { useCallback, useEffect, useMemo, useState, type PropsWithChildren } from "react";
import { LuX } from "react-icons/lu";
import { ToastContext, type ToastTone } from "./toast-context";
import "./toast.css";

const DISMISS_MS = 4000;

type Toast = { id: number; message: string; tone: ToastTone };

// One toast at a time: a newer message replaces the current one.
export function ToastProvider({ children }: PropsWithChildren) {
  const [toast, setToast] = useState<Toast | null>(null);

  const show = useCallback((message: string, options?: { tone?: ToastTone }) => {
    setToast({ id: Date.now(), message, tone: options?.tone ?? "success" });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), DISMISS_MS);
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
            <button type="button" className="toastClose" aria-label="Dismiss" onClick={() => setToast(null)}>
              <LuX aria-hidden="true" />
            </button>
          </div>
        )}
      </div>
    </ToastContext.Provider>
  );
}
