import { renderHook, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { describe, it, expect, vi } from "vitest";
import { useIdlePrefetch } from "./useIdlePrefetch";
import { getStatsByYear, getInstitutionsByCountry } from "../api/works";

vi.mock("../api/works", async () => {
  const actual = await vi.importActual<typeof import("../api/works")>("../api/works");
  const stub = () => vi.fn().mockResolvedValue([]);
  return {
    ...actual,
    getStatsByYear: stub(), getStatsByType: stub(), getStatsByCountry: stub(),
    getStatsScatter: stub(), getStatsOaByYear: stub(), getStatsTypePeriod: stub(), getStatsApc: stub(),
    getStatsApcCitations: stub(), getStatsTopicTrends: stub(), getStatsEmergingTopics: stub(),
    getInstitutionsByCountry: stub(), getCountryCollaborations: stub(),
  };
});

describe("useIdlePrefetch", () => {
  it("fills the cache under the keys the chart and globe pages read", async () => {
    const qc = new QueryClient();
    const wrapper = ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={qc}>{children}</QueryClientProvider>
    );
    renderHook(() => useIdlePrefetch(), { wrapper });
    await waitFor(() => expect(qc.getQueryData(["stats", "by-year", "{}"])).toEqual([]), { timeout: 4000 });
    expect(qc.getQueryData(["globe", "country-counts"])).toEqual([]);
    expect(getStatsByYear).toHaveBeenCalledWith({});
    expect(getInstitutionsByCountry).toHaveBeenCalledTimes(1);
  });
});
