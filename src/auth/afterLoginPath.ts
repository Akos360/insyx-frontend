import { useLocation } from "react-router-dom";

/** Fired by the API client when a session can no longer be refreshed. */
export const SESSION_EXPIRED_EVENT = "insyx:session-expired";

/**
 * Where to go after logging in: the page RequireAuth bounced the user from
 * (e.g. a shared /paper/... link), else the overview. Only same-app paths are
 * accepted, so a crafted state can't redirect off-site ("//evil.example").
 */
export function afterLoginPath(state: unknown): string {
  const from = (state as { from?: unknown } | null)?.from;
  return typeof from === "string" && from.startsWith("/") && !from.startsWith("//") ? from : "/explore";
}

export function useAfterLoginPath(): string {
  return afterLoginPath(useLocation().state);
}
