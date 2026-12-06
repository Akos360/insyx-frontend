import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach } from "vitest";
import SingleChartPage from "./SingleChartPage";
import {
  getStatsByYear, getStatsByField, getStatsByType, getStatsScatter, getStatsOaByYear,
  getStatsTypePeriod, getStatsApc, getWorkFields,
} from "../../api/works";

vi.mock("../../api/works", async () => {
  const actual = await vi.importActual<typeof import("../../api/works")>("../../api/works");
  return {
    ...actual,
    getStatsByYear: vi.fn(), getStatsByField: vi.fn(), getStatsByType: vi.fn(), getStatsScatter: vi.fn(),
    getStatsOaByYear: vi.fn(), getStatsTypePeriod: vi.fn(), getStatsApc: vi.fn(), getWorkFields: vi.fn(),
  };
});
vi.mock("../../theme/useTheme", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("echarts-gl", () => ({}));
vi.mock("echarts-for-react", () => ({ default: () => <div data-testid="chart" /> }));

function renderChart(chartId: string) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[`/graph/${chartId}`]}>
        <Routes><Route path="/graph/:chartId" element={<SingleChartPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("SingleChartPage", () => {
  beforeEach(() => {
    for (const fn of [getStatsByYear, getStatsByType, getStatsScatter, getStatsOaByYear, getStatsTypePeriod, getStatsApc, getWorkFields]) {
      vi.mocked(fn).mockResolvedValue([]);
    }
    vi.mocked(getStatsByField).mockResolvedValue([{ field: "AI", paper_count: 5 }] as never);
  });

  it("fetches only the shown chart's series (plus by-year for the paper count)", async () => {
    renderChart("papers-by-field");
    expect(await screen.findByTestId("chart")).toBeInTheDocument();
    expect(getStatsByField).toHaveBeenCalledTimes(1);
    expect(getStatsByYear).toHaveBeenCalledTimes(1);
    for (const fn of [getStatsByType, getStatsScatter, getStatsOaByYear, getStatsTypePeriod, getStatsApc]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  it("shows the chart's own empty state when its series has no rows", async () => {
    renderChart("papers-by-type");
    expect(await screen.findByText("No data for these filters")).toBeInTheDocument();
  });

  it("debounces the year input and keeps the chart on screen while it reloads", async () => {
    renderChart("papers-by-field");
    await screen.findByTestId("chart");
    await userEvent.type(screen.getByPlaceholderText("From"), "2015");
    expect(screen.getByTestId("chart")).toBeInTheDocument();
    await waitFor(() => expect(getStatsByField).toHaveBeenLastCalledWith(expect.objectContaining({ yearFrom: 2015 })));
    expect(getStatsByField).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("chart")).toBeInTheDocument();
  });
});
