import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ChartFilters } from '../api/works';

export type OaFilter = 'all' | 'open' | 'closed';

// URL params owned by the chart filters. Others (e.g. `sel`) are left alone.
const FILTER_KEYS = ['yearFrom', 'yearTo', 'field', 'oa', 'scholarly'] as const;
type FilterKey = (typeof FILTER_KEYS)[number];

// Typing "2015" shouldn't fire a request for 2, 20 and 201 on the way.
const YEAR_DEBOUNCE_MS = 400;

function parseYear(raw: string | null): number | '' {
  if (!raw) return '';
  const n = Number(raw);
  return Number.isInteger(n) ? n : '';
}

function parseOa(raw: string | null): OaFilter {
  return raw === 'open' || raw === 'closed' ? raw : 'all';
}

// Only the filter params, as a query string without "?", for links that keep the filters.
export function filterSearch(params: URLSearchParams): string {
  const out = new URLSearchParams();
  for (const k of FILTER_KEYS) {
    const v = params.get(k);
    if (v) out.set(k, v);
  }
  return out.toString();
}

export function withFilters(path: string, params: URLSearchParams): string {
  const qs = filterSearch(params);
  return qs ? `${path}?${qs}` : path;
}

// Merges a clicked category's /search params in as chart filters and drops `sel`.
export function applySelectionParams(prev: URLSearchParams, sel: Record<string, string>): URLSearchParams {
  const next = new URLSearchParams(prev);
  if (sel.field) next.set('field', sel.field);
  if (sel.yearFrom) next.set('yearFrom', sel.yearFrom);
  if (sel.yearTo) next.set('yearTo', sel.yearTo);
  if (sel.is_oa) next.set('oa', sel.is_oa === 'true' ? 'open' : 'closed');
  next.delete('sel');
  return next;
}

// Filters live in the URL, so a view survives reload, can be shared, and carries
// over between the chart grid and the single-chart page.
export function useChartFilters() {
  const [params, setParams] = useSearchParams();

  const yearFrom = parseYear(params.get('yearFrom'));
  const yearTo = parseYear(params.get('yearTo'));
  const field = params.get('field') ?? '';
  const oa = parseOa(params.get('oa'));
  const scholarly = params.get('scholarly') === 'true';

  function set(key: FilterKey, value: string | number) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === '' || value === 'all') next.delete(key);
      else next.set(key, String(value));
      return next;
    }, { replace: true });
  }

  function applySelection(sel: Record<string, string>) {
    setParams((prev) => applySelectionParams(prev, sel), { replace: true });
  }

  function reset() {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const k of FILTER_KEYS) next.delete(k);
      return next;
    }, { replace: true });
  }

  const [debouncedYears, setDebouncedYears] = useState({ yearFrom, yearTo });
  useEffect(() => {
    const t = setTimeout(() => setDebouncedYears({ yearFrom, yearTo }), YEAR_DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [yearFrom, yearTo]);

  const filters: ChartFilters = useMemo(() => ({
    yearFrom: debouncedYears.yearFrom === '' ? undefined : debouncedYears.yearFrom,
    yearTo: debouncedYears.yearTo === '' ? undefined : debouncedYears.yearTo,
    field: field || undefined,
    is_oa: oa === 'all' ? undefined : oa === 'open',
    scholarly: scholarly || undefined,
  }), [debouncedYears, field, oa, scholarly]);

  const isFiltered = yearFrom !== '' || yearTo !== '' || field !== '' || oa !== 'all' || scholarly;

  return {
    yearFrom, yearTo, field, oa, scholarly, filters, isFiltered,
    setYearFrom: (v: number | '') => set('yearFrom', v),
    setYearTo: (v: number | '') => set('yearTo', v),
    setField: (v: string) => set('field', v),
    setOa: (v: OaFilter) => set('oa', v),
    setScholarly: (v: boolean) => set('scholarly', v ? 'true' : ''),
    applySelection,
    reset,
  };
}
