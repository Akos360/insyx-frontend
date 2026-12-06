import { describe, it, expect, vi } from "vitest";
import type { QueryKey } from "@tanstack/react-query";
import { createPersistedQueryClient } from "./queryPersist";

// jsdom has no IndexedDB — stub idb-keyval so persistQueryClient's internal
// restore/removeClient calls resolve harmlessly instead of throwing
// "indexedDB is not defined" (a test-environment gap, not a real one: every
// actual browser this app runs in has IndexedDB).
vi.mock("idb-keyval", () => ({
  get: vi.fn().mockResolvedValue(undefined),
  set: vi.fn().mockResolvedValue(undefined),
  del: vi.fn().mockResolvedValue(undefined),
}));

describe("createPersistedQueryClient", () => {
  it("sets gcTime at least as long as the persisted cache's maxAge, so unused queries aren't evicted from memory before their persisted copy is meant to expire", () => {
    const { queryClient, persistOptions } = createPersistedQueryClient();
    const { staleTime, gcTime } = queryClient.getDefaultOptions().queries ?? {};
    expect(staleTime).toBe(2 * 60 * 1000);
    expect(gcTime).toBeGreaterThanOrEqual(persistOptions.maxAge!);
  });

  it("doesn't persist the Search/Authors/Institutions list queries, but still persists small successful ones", () => {
    const { queryClient, persistOptions } = createPersistedQueryClient();
    const shouldDehydrate = persistOptions.dehydrateOptions!.shouldDehydrateQuery!;
    const keys = [
      ["works", "search", { limit: 50, offset: 0 }],
      ["authors", "search", { limit: 50, offset: 0 }],
      ["institutions", "search", { limit: 50, offset: 0 }],
      ["stats", "by-year"],
      ["works", "detail", "W1"],
    ];
    for (const key of keys) queryClient.setQueryData(key, { ok: true });
    const persisted = (key: unknown[]) => shouldDehydrate(queryClient.getQueryCache().find({ queryKey: key, exact: true })!);
    expect(persisted(keys[0])).toBe(false);
    expect(persisted(keys[1])).toBe(false);
    expect(persisted(keys[2])).toBe(false);
    expect(persisted(keys[3])).toBe(true);
    expect(persisted(keys[4])).toBe(true);
  });

  it("still skips unsuccessful queries (the library's default)", () => {
    const { queryClient, persistOptions } = createPersistedQueryClient();
    const query = queryClient.getQueryCache().build(queryClient, { queryKey: ["stats", "by-field"] as QueryKey });
    expect(query.state.status).toBe("pending");
    expect(persistOptions.dehydrateOptions!.shouldDehydrateQuery!(query)).toBe(false);
  });
});
