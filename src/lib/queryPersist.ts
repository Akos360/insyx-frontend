import { QueryClient, defaultShouldDehydrateQuery, type Query } from "@tanstack/react-query";
import type { PersistQueryClientProviderProps } from "@tanstack/react-query-persist-client";
import { createAsyncStoragePersister } from "@tanstack/query-async-storage-persister";
import { get as idbGet, set as idbSet, del as idbDel } from "idb-keyval";

const DEFAULT_STALE_TIME = 2 * 60 * 1000;
// Corpus-wide data changes only on re-import, and the backend keeps the default answers warm.
export const STATS_STALE_TIME = 60 * 60 * 1000;
const PERSISTED_CACHE_MAX_AGE = 24 * 60 * 60 * 1000;

// List tables: up to 1,000 rows per page and a key per filter/sort/page combo would bloat IndexedDB.
const LIST_QUERY_ROOTS = ["works", "authors", "institutions"];

// Library default (successful queries only), minus the list tables and research.
function shouldPersistQuery(query: Query): boolean {
  const [root, kind] = query.queryKey;
  if (kind === "search" && LIST_QUERY_ROOTS.includes(root as string)) return false;
  // A user's research (notes, saved items) is private and edited often: keep it out of IndexedDB.
  if (root === "research") return false;
  return defaultShouldDehydrateQuery(query);
}

// For PersistQueryClientProvider, not persistQueryClient(): that restores after queries start
// fetching, so persisted answers would refetch. `buster` changes every build (vite.config.ts).
export function createPersistedQueryClient(): {
  queryClient: QueryClient;
  persistOptions: PersistQueryClientProviderProps["persistOptions"];
} {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: DEFAULT_STALE_TIME,
        // Must be >= maxAge: evicted queries drop out of the persisted cache too,
        // so the 5-minute default would cap persistence at 5 minutes.
        gcTime: PERSISTED_CACHE_MAX_AGE,
      },
    },
  });

  const persister = createAsyncStoragePersister({
    storage: {
      getItem: (key: string) => idbGet(key),
      setItem: (key: string, value: string) => idbSet(key, value),
      removeItem: (key: string) => idbDel(key),
    },
  });

  return {
    queryClient,
    persistOptions: {
      persister,
      maxAge: PERSISTED_CACHE_MAX_AGE,
      buster: __APP_VERSION__,
      dehydrateOptions: { shouldDehydrateQuery: shouldPersistQuery },
    },
  };
}
