import { api } from "./client";
import type { ChartFilters } from "./works";

/** The live filter half of a research's paper pool (saved, re-evaluated on every view). */
export interface ResearchFilters {
  domain?: string;
  yearFrom?: number;
  yearTo?: number;
  field?: string;
  is_oa?: boolean;
  search?: string;
}

export type ResearchItemKind = "work" | "author" | "institution";

export interface ResearchItem {
  id: string;
  researchId: string;
  kind: ResearchItemKind;
  refId: string;
  label: string;
  note: string | null;
  addedAt: string;
}

export interface Research {
  id: string;
  name: string;
  description: string | null;
  notes: string | null;
  filters: ResearchFilters | null;
  /** Set when the pool is frozen to a fixed snapshot of `frozenCount` papers. */
  frozenAt: string | null;
  frozenCount: number | null;
  createdAt: string;
  updatedAt: string;
}

/** owner: full access; viewer: shared with me, read-only. */
export type ResearchRole = "owner" | "viewer";

export interface ResearchSummary extends Research {
  role: ResearchRole;
  ownerEmail: string | null;
  counts: Record<ResearchItemKind, number>;
}

export interface ResearchDetail extends Research {
  role: ResearchRole;
  ownerEmail: string | null;
  items: ResearchItem[];
}

export interface ResearchShare {
  userId: string;
  email: string;
  name: string | null;
}

export interface PoolCitation {
  id: string;
  title: string;
  authors: string | null;
  publication_year: number | null;
  source_name: string | null;
  doi: string | null;
  oa_url: string | null;
}

export interface PoolWork {
  id: string;
  title: string;
  publication_year: number | null;
  cited_by_count: number;
  is_oa: boolean | null;
  type: string | null;
  source_name: string | null;
}

export interface PoolInstitution {
  id: string;
  name: string | null;
  country_code: string | null;
  latitude: number;
  longitude: number;
  paper_count: number;
  cited_by_count: number;
  saved: boolean;
}

export async function listResearch(): Promise<ResearchSummary[]> {
  return (await api.get<ResearchSummary[]>("/research")).data;
}

export async function createResearch(body: { name: string; description?: string; filters?: ResearchFilters | null }): Promise<Research> {
  return (await api.post<Research>("/research", body)).data;
}

export async function getResearch(id: string): Promise<ResearchDetail> {
  return (await api.get<ResearchDetail>(`/research/${id}`)).data;
}

export async function updateResearch(
  id: string,
  body: Partial<Pick<Research, "name" | "description" | "notes" | "filters">>,
): Promise<Research> {
  return (await api.patch<Research>(`/research/${id}`, body)).data;
}

export async function deleteResearch(id: string): Promise<void> {
  await api.delete(`/research/${id}`);
}

export async function addResearchItem(id: string, item: { kind: ResearchItemKind; refId: string; label: string }): Promise<ResearchItem> {
  return (await api.post<ResearchItem>(`/research/${id}/items`, item)).data;
}

export async function updateResearchItem(id: string, itemId: string, note: string | null): Promise<ResearchItem> {
  return (await api.patch<ResearchItem>(`/research/${id}/items/${itemId}`, { note })).data;
}

export async function removeResearchItem(id: string, itemId: string): Promise<void> {
  await api.delete(`/research/${id}/items/${itemId}`);
}

export async function getResearchWorks(id: string, limit = 50, offset = 0): Promise<{ total: number; items: PoolWork[] }> {
  return (await api.get(`/research/${id}/works`, { params: { limit, offset } })).data;
}

export async function getResearchInstitutions(id: string): Promise<PoolInstitution[]> {
  return (await api.get<PoolInstitution[]>(`/research/${id}/institutions`)).data;
}

/** One /works/stats/* series computed over the research pool; `series` is the same route segment. */
export async function getResearchStats<T>(id: string, series: string, filters: ChartFilters = {}): Promise<T> {
  return (await api.get<T>(`/research/${id}/stats/${series}`, { params: filters })).data;
}

export async function freezeResearch(id: string): Promise<Research> {
  return (await api.post<Research>(`/research/${id}/freeze`)).data;
}

export async function unfreezeResearch(id: string): Promise<Research> {
  return (await api.delete<Research>(`/research/${id}/freeze`)).data;
}

export async function listResearchShares(id: string): Promise<ResearchShare[]> {
  return (await api.get<ResearchShare[]>(`/research/${id}/shares`)).data;
}

export async function shareResearch(id: string, email: string): Promise<ResearchShare> {
  return (await api.post<ResearchShare>(`/research/${id}/shares`, { email })).data;
}

export async function unshareResearch(id: string, userId: string): Promise<void> {
  await api.delete(`/research/${id}/shares/${userId}`);
}

/** Plain link (the session cookie goes along), like the search page's CSV export. */
export function researchCsvUrl(id: string): string {
  return `${api.defaults.baseURL}/research/${id}/export.csv`;
}

export async function getResearchCitations(id: string): Promise<PoolCitation[]> {
  return (await api.get<PoolCitation[]>(`/research/${id}/citations`)).data;
}
