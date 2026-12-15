import { createContext } from "react";

export type ToastTone = "success" | "error" | "info";

export type ToastContextValue = {
  show: (message: string, options?: { tone?: ToastTone }) => void;
};

export const ToastContext = createContext<ToastContextValue | null>(null);
