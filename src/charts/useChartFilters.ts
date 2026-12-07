import { useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { ChartFilters } from '../api/works';

export type OaFilter = 'all' | 'open' | 'closed';

/** URL params owned by the chart filters; other params (e.g. `sel`) are left alone. */
export const FILTER_KEYS = ['yearFrom', 'yearTo', 'field', 'oa'] as const;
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

/** Only the filter params of `params`, as a query string (no leading "?"), for links that keep the current filters. */
export function filterSearch(params: URLSearchParams): string {
  const out = new URLSearchParams();
  for (const k of FILTER_KEYS) {
    const v = params.get(k);
    if (v) out.set(k, v);
  }
  return out.toString();
}

/** `path` plus the current filters, e.g. "/graph?yearFrom=2015". */
export function withFilters(path: string, params: URLSearchParams): string {
  const qs = filterSearch(params);
  return qs ? `${path}?${qs}` : path;
}

/**
 * `prev` with a clicked chart category (its /search params, see chartSelection.ts)
 * merged in as chart filters, and the open selection (`sel`) dropped.
 */
export function applySelectionParams(prev: URLSearchParams, sel: Record<string, string>): URLSearchParams {
  const next = new URLSearchParams(prev);
  if (sel.field) next.set('field', sel.field);
  if (sel.yearFrom) next.set('yearFrom', sel.yearFrom);
  if (sel.yearTo) next.set('yearTo', sel.yearTo);
  if (sel.is_oa) next.set('oa', sel.is_oa === 'true' ? 'open' : 'closed');
  next.delete('sel');
  return next;
}

/**
 * Chart filters (year range, field, open access) kept in the URL, so a filtered
 * view survives a reload and can be shared as a link. Shared by the chart grid
 * and the single-chart page, so moving between them keeps the same filters.
 */
export function useChartFilters() {
  const [params, setParams] = useSearchParams();

  const yearFrom = parseYear(params.get('yearFrom'));
  const yearTo = parseYear(params.get('yearTo'));
  const field = params.get('field') ?? '';
  const oa = parseOa(params.get('oa'));

  function set(key: FilterKey, value: string | number) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value === '' || value === 'all') next.delete(key);
      else next.set(key, String(value));
      return next;
    }, { replace: true });
  }

  /** Applies a clicked chart category as filters for every chart. */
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
  }), [debouncedYears, field, oa]);

  const isFiltered = yearFrom !== '' || yearTo !== '' || field !== '' || oa !== 'all';

  return {
    yearFrom, yearTo, field, oa, filters, isFiltered,
    setYearFrom: (v: number | '') => set('yearFrom', v),
    setYearTo: (v: number | '') => set('yearTo', v),
    setField: (v: string) => set('field', v),
    setOa: (v: OaFilter) => set('oa', v),
    applySelection,
    reset,
  };
}
