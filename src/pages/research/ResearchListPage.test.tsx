import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeEach, describe, expect, it, vi } from "vitest";
import ResearchListPage from "./ResearchListPage";
import { createResearch, listResearch, type ResearchSummary } from "../../api/research";

vi.mock("../../api/research", async () => {
  const actual = await vi.importActual<typeof import("../../api/research")>("../../api/research");
  return { ...actual, listResearch: vi.fn(), createResearch: vi.fn() };
});
vi.mock("../../api/works", async () => {
  const actual = await vi.importActual<typeof import("../../api/works")>("../../api/works");
  return { ...actual, getWorkFields: vi.fn().mockResolvedValue([]), getWorkDomains: vi.fn().mockResolvedValue([]) };
});

const summary = (over: Partial<ResearchSummary> = {}): ResearchSummary => ({
  id: "r1", name: "LLM survey", description: null, notes: null, filters: null, frozenAt: null, frozenCount: null,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z", role: "owner", ownerEmail: null,
  counts: { work: 3, author: 1, institution: 0 }, ...over,
});

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/research"]}>
        <Routes>
          <Route path="/research" element={<ResearchListPage />} />
          <Route path="/research/:researchId" element={<p>detail page</p>} />
        </Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("ResearchListPage", () => {
  beforeEach(() => {
    vi.mocked(listResearch).mockResolvedValue([]);
  });

  it("shows the empty state when there is no research", async () => {
    renderPage();
    expect(await screen.findByText(/No research yet/)).toBeInTheDocument();
  });

  it("lists research tiles with frozen and shared tags", async () => {
    vi.mocked(listResearch).mockResolvedValue([
      summary({ frozenAt: "2026-02-01T00:00:00Z" }),
      summary({ id: "r2", name: "Shared one", role: "viewer", ownerEmail: "bob@x.com" }),
    ]);
    renderPage();
    expect(await screen.findByRole("link", { name: /LLM survey/ })).toHaveAttribute("href", "/research/r1");
    expect(screen.getByText("frozen")).toBeInTheDocument();
    expect(screen.getByText("shared with me")).toBeInTheDocument();
    expect(screen.getByText("by bob@x.com")).toBeInTheDocument();
  });

  it("shows an error with a retry that refetches", async () => {
    vi.mocked(listResearch).mockRejectedValueOnce(new Error("down"));
    renderPage();
    expect(await screen.findByText("Couldn't load your research.")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByText(/No research yet/)).toBeInTheDocument();
  });

  it("creates a research with trimmed values and opens it", async () => {
    vi.mocked(createResearch).mockResolvedValue(summary({ id: "new1" }));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /New research/ }));
    expect(screen.getByRole("button", { name: "Create" })).toBeDisabled();
    await userEvent.type(screen.getByLabelText("Name"), "  My topic ");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByText("detail page")).toBeInTheDocument();
    expect(createResearch).toHaveBeenCalledWith({ name: "My topic", description: undefined, filters: null });
  });

  it("keeps the form and shows an alert when creating fails", async () => {
    vi.mocked(createResearch).mockRejectedValue(new Error("400"));
    renderPage();
    await userEvent.click(await screen.findByRole("button", { name: /New research/ }));
    await userEvent.type(screen.getByLabelText("Name"), "X");
    await userEvent.click(screen.getByRole("button", { name: "Create" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Could not create the research.");
    expect(screen.getByLabelText("Name")).toHaveValue("X");
  });
});
