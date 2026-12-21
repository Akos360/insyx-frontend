import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ResearchPage from "./ResearchPage";
import { ToastProvider } from "../../components/common/ToastProvider";
import {
  deleteResearch, getResearch, getResearchStats, listResearch, removeResearchItem, updateResearch,
  type ResearchDetail, type ResearchSummary,
} from "../../api/research";
import { CHART_LIST } from "../../charts/chartList";

vi.mock("../../api/research", async () => {
  const actual = await vi.importActual<typeof import("../../api/research")>("../../api/research");
  return {
    ...actual,
    getResearch: vi.fn(), getResearchStats: vi.fn(), deleteResearch: vi.fn(), updateResearch: vi.fn(), listResearch: vi.fn(),
    removeResearchItem: vi.fn(), listResearchShares: vi.fn().mockResolvedValue([]),
  };
});
vi.mock("../../theme/useTheme", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("echarts-for-react", () => ({ default: () => null }));
// MapLibre needs WebGL, which jsdom lacks.
vi.mock("../../components/research/ResearchMap", () => ({ default: () => null }));

// One non-empty row per stats route, so every chart gets past its empty state.
const STATS: Record<string, unknown[]> = {
  "by-year": [{ publication_year: 2020, paper_count: 2, avg_citations: 3, total_citations: 6 }],
  "by-type": [{ type: "article", paper_count: 2, avg_citations: 3 }],
  "by-country": [{ country_code: "SK", paper_count: 2, avg_citations: 3, total_citations: 6 }],
  scatter: [{ id: "W1", publication_year: 2020, cited_by_count: 5, title: "A" }],
  "oa-ratio": [{ publication_year: 2020, total: 2, oa_count: 1, oa_pct: 50 }],
  "type-period": [{ type: "article", period_index: 0, paper_count: 2 }],
  apc: [{ source_name: "J", paper_count: 2, avg_apc: 1000, oa_pct: 50 }],
  "apc-citations": [{ band: "0", band_index: 0, paper_count: 2, avg_citations: 3, median_citations: 3 }],
  "topic-trends": [{ topic: "T", publication_year: 2020, paper_count: 2, year_total: 4 }],
  "emerging-topics": [{
    topic: "T", recent: 2, baseline: 1, recent_total: 4, baseline_total: 4,
    recent_from: 2022, recent_to: 2024, baseline_from: 2019, baseline_to: 2021, growth: 2,
  }],
};

const research = (over: Partial<ResearchDetail> = {}): ResearchDetail => ({
  id: "r1", name: "LLM survey", description: null, notes: null, filters: null, frozenAt: null, frozenCount: null,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z", role: "owner", ownerEmail: null,
  items: [
    { id: "i1", researchId: "r1", kind: "author", refId: "A1", label: "Ada Lovelace", note: "key author", addedAt: "" },
  ],
  ...over,
});

function renderPage(path = "/research/r1", qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  return render(
    <QueryClientProvider client={qc}>
      <ToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/research" element={<p>list page</p>} />
            <Route path="/research/:researchId" element={<ResearchPage />} />
          </Routes>
        </MemoryRouter>
      </ToastProvider>
    </QueryClientProvider>,
  );
}

const summary = (id: string) => ({ id, name: id }) as ResearchSummary;

describe("ResearchPage", () => {
  beforeEach(() => {
    vi.mocked(getResearch).mockResolvedValue(research());
    vi.mocked(getResearchStats).mockImplementation(async (_id, series) => STATS[series]);
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("shows an error with a way back when the research can't be loaded", async () => {
    vi.mocked(getResearch).mockRejectedValue(new Error("404"));
    renderPage();
    expect(await screen.findByText(/Couldn't load this research/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /All research/ })).toHaveAttribute("href", "/research");
  });

  it("renders one labelled chart per chart in the list", async () => {
    renderPage();
    const charts = await screen.findByRole("region", { name: "Charts of the research pool" });
    expect(await within(charts).findAllByRole("img")).toHaveLength(CHART_LIST.length);
    expect(getResearchStats).toHaveBeenCalledWith("r1", "by-year", {});
  });

  it("hides a deleted research at once and deletes it after the undo toast runs out", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(deleteResearch).mockResolvedValue();
    vi.mocked(listResearch).mockResolvedValue([summary("r1"), summary("r2")]);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    qc.setQueryData(["research", "list"], [summary("r1"), summary("r2")]);
    renderPage("/research/r1", qc);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(await screen.findByRole("button", { name: /Delete/ }));

    expect(await screen.findByText("list page")).toBeInTheDocument();
    expect(screen.getByRole("status")).toHaveTextContent("Research deleted.");
    await waitFor(() => expect(qc.getQueryData<ResearchSummary[]>(["research", "list"])?.map((r) => r.id)).toEqual(["r2"]));
    expect(deleteResearch).not.toHaveBeenCalled();

    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(deleteResearch).toHaveBeenCalledWith("r1");
  });

  it("undo keeps the research and brings it back to the list", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    vi.mocked(listResearch).mockResolvedValue([summary("r1"), summary("r2")]);
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    renderPage("/research/r1", qc);
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    await user.click(await screen.findByRole("button", { name: /Delete/ }));
    // The list wasn't cached: it is loaded first, then the research is hidden from it.
    await waitFor(() => expect(qc.getQueryData<ResearchSummary[]>(["research", "list"])?.map((r) => r.id)).toEqual(["r2"]));

    await user.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
    await act(() => vi.advanceTimersByTimeAsync(6000));
    expect(deleteResearch).not.toHaveBeenCalled();
    expect(qc.getQueryState(["research", "list"])?.isInvalidated).toBe(true);
  });

  it("renames on blur with the trimmed name", async () => {
    vi.mocked(updateResearch).mockResolvedValue(research({ name: "New name" }));
    renderPage();
    const name = await screen.findByLabelText("Research name");
    await userEvent.clear(name);
    await userEvent.type(name, " New name ");
    await userEvent.tab();
    expect(updateResearch).toHaveBeenCalledWith("r1", { name: "New name" });
  });

  it("lists saved authors with their notes and removes one", async () => {
    vi.mocked(removeResearchItem).mockResolvedValue();
    renderPage("/research/r1?tab=authors");
    expect(await screen.findByRole("link", { name: "Ada Lovelace" })).toHaveAttribute("href", "/author/A1");
    expect(screen.getByDisplayValue("key author")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Remove Ada Lovelace" }));
    expect(removeResearchItem).toHaveBeenCalledWith("r1", "i1");
  });

  it("shows the institutions empty state", async () => {
    renderPage("/research/r1?tab=institutions");
    expect(await screen.findByText(/No institutions saved yet/)).toBeInTheDocument();
  });

  it("is read-only for a viewer", async () => {
    vi.mocked(getResearch).mockResolvedValue(research({ role: "viewer", ownerEmail: "bob@x.com" }));
    renderPage("/research/r1?tab=authors");
    expect(await screen.findByRole("heading", { name: "LLM survey" })).toBeInTheDocument();
    expect(screen.getByText(/Shared by bob@x.com/)).toBeInTheDocument();
    expect(screen.getByText("key author")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Delete/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Remove Ada Lovelace" })).not.toBeInTheDocument();
    expect(screen.queryByLabelText("Research name")).not.toBeInTheDocument();
  });
});
