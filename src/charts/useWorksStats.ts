import { useMemo } from 'react';
import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import {
  getStatsByYear, getStatsByField, getStatsByType, getStatsByCountry, getStatsScatter, getStatsOaByYear,
  getStatsTypePeriod, getStatsApc, getStatsApcCitations, getStatsTopicTrends, getStatsEmergingTopics, type ChartFilters,
} from '../api/works';
import { getResearchStats } from '../api/research';
import type { ChartStatsData } from './buildChartOption';

export type StatsSeries = keyof ChartStatsData;

// Which series each chart reads. Mirrors buildChartOption's switch.
export const CHART_SERIES: Record<string, StatsSeries> = {
  'papers-by-field':   'byField',
  'papers-by-type':    'byType',
  'papers-by-year':    'byYear',
  'citations-by-year': 'byYear',
  'year-vs-citations': 'scatter',
  'apc-by-publisher':  'apc',
  'citations-by-apc':  'apcCitations',
  'type-period':       'typePeriod',
  'citations-per-paper-by-year': 'byYear',
  'citations-per-paper-by-type': 'byType',
  'oa-share-by-year':  'oaByYear',
  'papers-by-country': 'byCountry',
  'citations-per-paper-by-country': 'byCountry',
  'topic-trends':      'topicTrends',
  'emerging-topics':   'emergingTopics',
};

// Key segments are shared with SingleChartPage, so the cache is too.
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
  topicTrends: { key: 'topic-trends', fetch: getStatsTopicTrends },
  emergingTopics: { key: 'emerging-topics', fetch: getStatsEmergingTopics },
};

export interface UseWorksStatsOptions {
  // For previews: avoids a refetch on every mount.
  staleTime?: number;
  // Applied to every series. Omitted = whole corpus.
  filters?: ChartFilters;
  // Compute every series over this research's paper pool instead.
  researchId?: string;
}

export interface UseWorksStatsResult {
  data: ChartStatsData;
  // Per series, so one slow or failing series only affects its charts (see CHART_SERIES).
  // Use isPending, not isLoading: during the IndexedDB restore isLoading is false while
  // still pending, which would flash an empty chart on every hard refresh.
  queries: Record<StatsSeries, UseQueryResult<unknown>>;
}

const NO_FILTERS: ChartFilters = {};

function useSeries<S extends StatsSeries>(series: S, filters: ChartFilters, staleTime?: number, researchId?: string) {
  const { key, fetch } = SERIES_FETCH[series];
  return useQuery({
    // Research series get their own key, so they never mix with the corpus-wide cache.
    queryKey: researchId
      ? ['research', researchId, 'stats', key, JSON.stringify(filters)]
      : ['stats', key, JSON.stringify(filters)],
    queryFn: () => (researchId ? getResearchStats<ChartStatsData[S]>(researchId, key, filters) : fetch(filters)),
    staleTime,
    // Keep the old chart while a filter change loads instead of flashing the skeleton.
    placeholderData: keepPreviousData,
  });
}

// Shared by GraphPage and GraphPreview, so React Query dedupes their requests.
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
  const topicTrends = useSeries('topicTrends', filters, staleTime, researchId);
  const emergingTopics = useSeries('emergingTopics', filters, staleTime, researchId);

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
      topicTrends: topicTrends.data ?? [],
      emergingTopics: emergingTopics.data ?? [],
    }),
    [byYear.data, byField.data, byType.data, byCountry.data, scatter.data, oaByYear.data, typePeriod.data, apc.data, apcCitations.data, topicTrends.data, emergingTopics.data],
  );

  return { data, queries: { byYear, byField, byType, byCountry, scatter, oaByYear, typePeriod, apc, apcCitations, topicTrends, emergingTopics } };
}
