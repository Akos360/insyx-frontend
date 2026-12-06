// Mirrors the backend's own cap (WorksService.MAX_LIST_LIMIT) — it rejects
// any limit above this with HTTP 400, so no option may exceed it.
export const MAX_PAGE_SIZE = 1000;

export const PAGE_SIZE_OPTIONS = [50, 100, 250, MAX_PAGE_SIZE] as const;

/**
 * Parses a URL-sourced pageSize into one of PAGE_SIZE_OPTIONS. An old shared
 * link from when "All" sent 10,000 (or any other value above the cap) gets the
 * largest allowed page instead of a 400; anything else unknown gets `fallback`.
 */
export function parsePageSize(raw: string | null, fallback: number): number {
  const n = Number(raw);
  if ((PAGE_SIZE_OPTIONS as readonly number[]).includes(n)) return n;
  return raw !== null && n > MAX_PAGE_SIZE ? MAX_PAGE_SIZE : fallback;
}
