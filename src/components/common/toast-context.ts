import { createContext } from "react";

export type ToastTone = "success" | "error" | "info";

export type ToastAction = { label: string; onClick: () => void };

// A toast with an action stays this long, so callers can time a deferred step (e.g. undo) to it.
export const ACTION_TOAST_MS = 6000;

export type ToastContextValue = {
  show: (message: string, options?: { tone?: ToastTone; action?: ToastAction }) => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);
