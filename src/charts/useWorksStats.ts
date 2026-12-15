import { useMemo } from 'react';
import { keepPreviousData, useQuery, type UseQueryResult } from '@tanstack/react-query';
import {
  getStatsByYear, getStatsByType, getStatsByCountry, getStatsScatter, getStatsOaByYear,
  getStatsTypePeriod, getStatsApc, getStatsApcCitations, getStatsTopicTrends, getStatsEmergingTopics, type ChartFilters,
} from '../api/works';
import { getResearchStats } from '../api/research';
import type { ChartStatsData } from './buildChartOption';
import { STATS_STALE_TIME } from '../lib/queryPersist';

export type StatsSeries = keyof ChartStatsData;

// Which series each chart reads. Mirrors buildChartOption's switch.
export const CHART_SERIES: Record<string, StatsSeries> = {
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

// Corpus-wide query for one series; shared with SingleChartPage and the idle prefetch.
export function statsQueryKey(series: StatsSeries, filters: ChartFilters) {
  return ['stats', SERIES_FETCH[series].key, JSON.stringify(filters)];
}

function useSeries<S extends StatsSeries>(series: S, filters: ChartFilters, researchId?: string) {
  const { key, fetch } = SERIES_FETCH[series];
  return useQuery({
    // Research series get their own key, so they never mix with the corpus-wide cache.
    queryKey: researchId
      ? ['research', researchId, 'stats', key, JSON.stringify(filters)]
      : statsQueryKey(series, filters),
    queryFn: () => (researchId ? getResearchStats<ChartStatsData[S]>(researchId, key, filters) : fetch(filters)),
    // A research pool can change, so only corpus-wide data stays fresh for long.
    staleTime: researchId ? undefined : STATS_STALE_TIME,
    // Keep the old chart while a filter change loads instead of flashing the skeleton.
    placeholderData: keepPreviousData,
  });
}

// Shared by GraphPage and GraphPreview, so React Query dedupes their requests.
export function useWorksStats(options: UseWorksStatsOptions = {}): UseWorksStatsResult {
  const { filters = NO_FILTERS, researchId } = options;
  const byYear = useSeries('byYear', filters, researchId);
  const byType = useSeries('byType', filters, researchId);
  const byCountry = useSeries('byCountry', filters, researchId);
  const scatter = useSeries('scatter', filters, researchId);
  const oaByYear = useSeries('oaByYear', filters, researchId);
  const typePeriod = useSeries('typePeriod', filters, researchId);
  const apc = useSeries('apc', filters, researchId);
  const apcCitations = useSeries('apcCitations', filters, researchId);
  const topicTrends = useSeries('topicTrends', filters, researchId);
  const emergingTopics = useSeries('emergingTopics', filters, researchId);

  const data: ChartStatsData = useMemo(
    () => ({
      byYear: byYear.data ?? [],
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
    [byYear.data, byType.data, byCountry.data, scatter.data, oaByYear.data, typePeriod.data, apc.data, apcCitations.data, topicTrends.data, emergingTopics.data],
  );

  return { data, queries: { byYear, byType, byCountry, scatter, oaByYear, typePeriod, apc, apcCitations, topicTrends, emergingTopics } };
}
