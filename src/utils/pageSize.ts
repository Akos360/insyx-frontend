// Mirrors the backend cap: a larger limit gets HTTP 400.
export const MAX_PAGE_SIZE = 1000;

export const PAGE_SIZE_OPTIONS = [50, 100, 250, MAX_PAGE_SIZE] as const;

// A value above the cap (e.g. an old 10,000 link) gets the largest page instead of a 400;
// anything else unknown gets `fallback`.
export function parsePageSize(raw: string | null, fallback: number): number {
  const n = Number(raw);
  if ((PAGE_SIZE_OPTIONS as readonly number[]).includes(n)) return n;
  return raw !== null && n > MAX_PAGE_SIZE ? MAX_PAGE_SIZE : fallback;
}
