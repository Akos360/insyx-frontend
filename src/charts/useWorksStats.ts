import { useMemo } from 'react';
import { useQuery, type UseQueryResult } from '@tanstack/react-query';
import {
  getStatsByYear, getStatsByField, getStatsByType, getStatsScatter, getStatsOaByYear,
  getStatsTypePeriod, getStatsApc, type ChartFilters,
} from '../api/works';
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
  'type-period':       'typePeriod',
};

/** Query-key segment + fetcher per series; the key segments are shared with SingleChartPage so the cache is too. */
export const SERIES_FETCH: { [S in StatsSeries]: { key: string; fetch: (filters: ChartFilters) => Promise<ChartStatsData[S]> } } = {
  byYear:     { key: 'by-year',     fetch: getStatsByYear },
  byField:    { key: 'by-field',    fetch: getStatsByField },
  byType:     { key: 'by-type',     fetch: getStatsByType },
  scatter:    { key: 'scatter',     fetch: (filters) => getStatsScatter(filters) },
  oaByYear:   { key: 'oa-ratio',    fetch: getStatsOaByYear },
  typePeriod: { key: 'type-period', fetch: getStatsTypePeriod },
  apc:        { key: 'apc',         fetch: getStatsApc },
};

export interface UseWorksStatsOptions {
  /** For previews: avoids refetch on every mount (React Query already dedupes by key regardless). */
  staleTime?: number;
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

function useSeries<S extends StatsSeries>(series: S, staleTime?: number) {
  return useQuery({ queryKey: ['stats', SERIES_FETCH[series].key], queryFn: () => SERIES_FETCH[series].fetch({}), staleTime });
}

/** Fetches the pre-aggregated stats series; shared by GraphPage and GraphPreview so React Query dedupes requests between them. */
export function useWorksStats(options: UseWorksStatsOptions = {}): UseWorksStatsResult {
  const { staleTime } = options;
  const byYear = useSeries('byYear', staleTime);
  const byField = useSeries('byField', staleTime);
  const byType = useSeries('byType', staleTime);
  const scatter = useSeries('scatter', staleTime);
  const oaByYear = useSeries('oaByYear', staleTime);
  const typePeriod = useSeries('typePeriod', staleTime);
  const apc = useSeries('apc', staleTime);

  const data: ChartStatsData = useMemo(
    () => ({
      byYear: byYear.data ?? [],
      byField: byField.data ?? [],
      byType: byType.data ?? [],
      scatter: scatter.data ?? [],
      oaByYear: oaByYear.data ?? [],
      typePeriod: typePeriod.data ?? [],
      apc: apc.data ?? [],
    }),
    [byYear.data, byField.data, byType.data, scatter.data, oaByYear.data, typePeriod.data, apc.data],
  );

  return { data, queries: { byYear, byField, byType, scatter, oaByYear, typePeriod, apc } };
}
