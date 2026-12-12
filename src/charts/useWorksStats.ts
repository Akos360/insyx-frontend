import { useMemo } from 'react';
import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import {
  getStatsByYear, getStatsByField, getStatsByType, getStatsByCountry, getStatsScatter, getStatsOaByYear,
  getStatsTypePeriod, getStatsApc, getStatsApcCitations, type ChartFilters,
} from '../api/works';
import { getResearchStats } from '../api/research';
import type { ChartStatsData } from './buildChartOption';

export type StatsSeries = keyof ChartStatsData;

/** Which stats series each chart reads — mirrors buildChartOption's switch. */
export const CHART_SERIES: Record<string, StatsSeries> = {
  'papers-by-field':   'byField',
  'papers-by-type':    'byType',
  'papers-by-year':    'byYear',
  'citations-by-year': 'byYear',
  'year-vs-citations': 'scatter',
  'open-access':       'oaByYear',
  'apc-by-publisher':  'apc',
  'citations-by-apc':  'apcCitations',
  'type-period':       'typePeriod',
  'citations-per-paper-by-year': 'byYear',
  'citations-per-paper-by-type': 'byType',
  'oa-share-by-year':  'oaByYear',
  'papers-by-country': 'byCountry',
  'citations-per-paper-by-country': 'byCountry',
};

/** Query-key segment + fetcher per series; the key segments are shared with SingleChartPage so the cache is too. */
export const SERIES_FETCH: { [S in StatsSeries]: { key: string; fetch: (filters: ChartFilters) => Promise<ChartStatsData[S]> } } = {
  byYear:     { key: 'by-year',     fetch: getStatsByYear },
  byField:    { key: 'by-field',    fetch: getStatsByField },
  byType:     { key: 'by-type',     fetch: getStatsByType },
  byCountry:  { key: 'by-country',  fetch: getStatsByCountry },
  scatter:    { key: 'scatter',     fetch: (filters) => getStatsScatter(filters) },
  oaByYear:   { key: 'oa-ratio',    fetch: getStatsOaByYear },
  typePeriod: { key: 'type-period', fetch: getStatsTypePeriod },
  apc:        { key: 'apc',         fetch: getStatsApc },
  apcCitations: { key: 'apc-citations', fetch: getStatsApcCitations },
};

export interface UseWorksStatsOptions {
  /** For previews: avoids refetch on every mount (React Query already dedupes by key regardless). */
  staleTime?: number;
  /** Applied to every series (the chart grid's filter bar); omitted = whole corpus. */
  filters?: ChartFilters;
  /** Compute every series over this research's paper pool instead of the whole corpus. */
  researchId?: string;
}

export interface UseWorksStatsResult {
  data: ChartStatsData;
  /**
   * Per-series query state, so one slow or failing series only affects the
   * charts that read it (find a chart's series via CHART_SERIES). Use isPending,
   * not isLoading — under PersistQueryClientProvider, isLoading is falsely
   * false during the IndexedDB-restore window (pending but not yet fetching),
   * which would flash an empty/error chart on every hard refresh.
   */
  queries: Record<StatsSeries, UseQueryResult<unknown>>;
}

const NO_FILTERS: ChartFilters = {};

// Key shape ['stats', series, JSON filters] matches SingleChartPage's, so the grid and the full view share cached answers.
function useSeries<S extends StatsSeries>(series: S, filters: ChartFilters, staleTime?: number, researchId?: string) {
  const { key, fetch } = SERIES_FETCH[series];
  return useQuery({
    // A research's series live under their own key, so they never mix with the corpus-wide cache.
    queryKey: researchId
      ? ['research', researchId, 'stats', key, JSON.stringify(filters)]
      : ['stats', key, JSON.stringify(filters)],
    queryFn: () => (researchId ? getResearchStats<ChartStatsData[S]>(researchId, key, filters) : fetch(filters)),
    staleTime,
    // Keep the old chart while a filter change loads, instead of flashing the skeleton.
    placeholderData: keepPreviousData,
  });
}

/** Fetches the pre-aggregated stats series; shared by GraphPage and GraphPreview so React Query dedupes requests between them. */
export function useWorksStats(options: UseWorksStatsOptions = {}): UseWorksStatsResult {
  const { staleTime, filters = NO_FILTERS, researchId } = options;
  const byYear = useSeries('byYear', filters, staleTime, researchId);
  const byField = useSeries('byField', filters, staleTime, researchId);
  const byType = useSeries('byType', filters, staleTime, researchId);
  const byCountry = useSeries('byCountry', filters, staleTime, researchId);
  const scatter = useSeries('scatter', filters, staleTime, researchId);
  const oaByYear = useSeries('oaByYear', filters, staleTime, researchId);
  const typePeriod = useSeries('typePeriod', filters, staleTime, researchId);
  const apc = useSeries('apc', filters, staleTime, researchId);
  const apcCitations = useSeries('apcCitations', filters, staleTime, researchId);

  const data: ChartStatsData = useMemo(
    () => ({
      byYear: byYear.data ?? [],
      byField: byField.data ?? [],
      byType: byType.data ?? [],
      byCountry: byCountry.data ?? [],
      scatter: scatter.data ?? [],
      oaByYear: oaByYear.data ?? [],
      typePeriod: typePeriod.data ?? [],
      apc: apc.data ?? [],
      apcCitations: apcCitations.data ?? [],
    }),
    [byYear.data, byField.data, byType.data, byCountry.data, scatter.data, oaByYear.data, typePeriod.data, apc.data, apcCitations.data],
  );

  return { data, queries: { byYear, byField, byType, byCountry, scatter, oaByYear, typePeriod, apc, apcCitations } };
}
