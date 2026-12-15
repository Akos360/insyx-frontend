import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach } from "vitest";
import SingleChartPage from "./SingleChartPage";
import {
  getStatsByYear, getStatsByType, getStatsScatter, getStatsOaByYear,
  getStatsTypePeriod, getStatsApc, getWorkFields,
} from "../../api/works";

vi.mock("../../api/works", async () => {
  const actual = await vi.importActual<typeof import("../../api/works")>("../../api/works");
  return {
    ...actual,
    getStatsByYear: vi.fn(), getStatsByType: vi.fn(), getStatsScatter: vi.fn(),
    getStatsOaByYear: vi.fn(), getStatsTypePeriod: vi.fn(), getStatsApc: vi.fn(), getWorkFields: vi.fn(),
  };
});
vi.mock("../../theme/useTheme", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("echarts-for-react", () => ({
  default: (p: { role?: string; "aria-label"?: string }) => <div data-testid="chart" role={p.role} aria-label={p["aria-label"]} />,
}));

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
    for (const fn of [getStatsByYear, getStatsByType, getStatsOaByYear, getStatsTypePeriod, getStatsApc, getWorkFields]) {
      vi.mocked(fn).mockResolvedValue([]);
    }
    vi.mocked(getStatsScatter).mockResolvedValue([{ id: "W1", publication_year: 2020, cited_by_count: 5, title: "A" }]);
  });

  it("fetches only the shown chart's series (plus by-year for the paper count)", async () => {
    renderChart("year-vs-citations");
    expect(await screen.findByRole("img", { name: /^Year vs\. Citations chart\. Log scale/ })).toBeInTheDocument();
    expect(getStatsScatter).toHaveBeenCalledTimes(1);
    expect(getStatsByYear).toHaveBeenCalledTimes(1);
    for (const fn of [getStatsByType, getStatsOaByYear, getStatsTypePeriod, getStatsApc]) {
      expect(fn).not.toHaveBeenCalled();
    }
  });

  it("shows the chart's own empty state when its series has no rows", async () => {
    renderChart("papers-by-type");
    expect(await screen.findByText("No data for these filters")).toBeInTheDocument();
  });

  it("debounces the year input and keeps the chart on screen while it reloads", async () => {
    renderChart("year-vs-citations");
    await screen.findByTestId("chart");
    await userEvent.type(screen.getByPlaceholderText("From"), "2015");
    expect(screen.getByTestId("chart")).toBeInTheDocument();
    await waitFor(() => expect(getStatsScatter).toHaveBeenLastCalledWith(expect.objectContaining({ yearFrom: 2015 })));
    expect(getStatsScatter).toHaveBeenCalledTimes(2);
    expect(screen.getByTestId("chart")).toBeInTheDocument();
  });

  it("explains an inverted year range next to the inputs, and clears it once valid", async () => {
    renderChart("year-vs-citations");
    await screen.findByTestId("chart");
    await userEvent.type(screen.getByLabelText("From year"), "2020");
    await userEvent.type(screen.getByLabelText("To year"), "2010");
    expect(screen.getByText(/From year is after To year/)).toBeInTheDocument();
    expect(screen.getByLabelText("From year")).toHaveAttribute("aria-invalid", "true");
    await userEvent.clear(screen.getByLabelText("To year"));
    expect(screen.queryByText(/From year is after To year/)).not.toBeInTheDocument();
  });

  it("says why invalid periods are ignored", async () => {
    renderChart("type-period");
    await userEvent.clear(screen.getByLabelText("Period 1 to"));
    await userEvent.type(screen.getByLabelText("Period 1 to"), "2000");
    expect(screen.getByText(/invalid ones are ignored/)).toBeInTheDocument();
  });
});
