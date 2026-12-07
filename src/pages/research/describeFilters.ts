import type { ResearchFilters } from "../../api/research";

/** One-line human summary of a pool's filters, e.g. `"llm" · AI · 2018–2022 · open access`. */
export function describeFilters(f: ResearchFilters): string {
  const parts: string[] = [];
  if (f.search) parts.push(`"${f.search}"`);
  if (f.domain) parts.push(f.domain);
  if (f.field) parts.push(f.field);
  if (f.yearFrom !== undefined || f.yearTo !== undefined) parts.push(`${f.yearFrom ?? "…"}–${f.yearTo ?? "…"}`);
  if (f.is_oa !== undefined) parts.push(f.is_oa ? "open access" : "closed access");
  return parts.join(" · ") || "none";
}

/** True when no filter is set, i.e. the pool would be hand-picked papers only. */
export function isEmptyFilters(f: ResearchFilters | null | undefined): boolean {
  return !f || Object.values(f).every((v) => v === undefined || v === "");
}
