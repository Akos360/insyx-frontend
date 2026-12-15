import { useEffect } from "react";
import { useIsRestoring, useQueryClient } from "@tanstack/react-query";
import { SERIES_FETCH, statsQueryKey, type StatsSeries } from "../charts/useWorksStats";
import { countryCollaborationsQuery, countryCountsQuery, institutionsMapQuery } from "../components/globe/globeQueries";
import { STATS_STALE_TIME } from "./queryPersist";

// Once the browser is idle, loads the default charts and globe layers, so the first visit to
// Graph or Globe draws at once. Waits for the IndexedDB restore, so cached data isn't refetched.
export function useIdlePrefetch() {
  const queryClient = useQueryClient();
  const isRestoring = useIsRestoring();

  useEffect(() => {
    if (isRestoring) return;
    const run = () => {
      for (const series of Object.keys(SERIES_FETCH) as StatsSeries[]) {
        void queryClient.prefetchQuery({
          queryKey: statsQueryKey(series, {}),
          queryFn: (): Promise<unknown> => SERIES_FETCH[series].fetch({}),
          staleTime: STATS_STALE_TIME,
        });
      }
      void queryClient.prefetchQuery(countryCountsQuery);
      void queryClient.prefetchQuery(countryCollaborationsQuery);
      void queryClient.prefetchQuery(institutionsMapQuery);
    };
    if ("requestIdleCallback" in window) {
      const id = requestIdleCallback(run, { timeout: 3000 });
      return () => cancelIdleCallback(id);
    }
    const id = setTimeout(run, 1500);
    return () => clearTimeout(id);
  }, [queryClient, isRestoring]);
}
