import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi } from "vitest";
import AuthorPage from "./AuthorPage";
import { getAuthor, type AuthorDetail } from "../../api/works";

vi.mock("../../api/works", async () => {
  const actual = await vi.importActual<typeof import("../../api/works")>("../../api/works");
  return { ...actual, getAuthor: vi.fn() };
});
vi.mock("../../theme/useTheme", () => ({ useTheme: () => ({ theme: "light" }) }));
vi.mock("echarts-for-react", () => ({ default: () => null }));

const TOTAL = 60;

function page(offset: number, count: number): AuthorDetail {
  return {
    authorId: "A1", displayName: "Jane Doe", orcid: null, countryCode: null, firstInstitutionName: null,
    hIndex: 1, totalCitations: 0, fields: [], yearsActive: null, papersByYear: [], topCitedPapers: [],
    papersTotal: TOTAL, limit: 25, offset,
    papers: Array.from({ length: count }, (_, i) => ({
      id: `W${offset + i}`, title: `Paper ${offset + i}`, publication_year: 2020, field: null, domain: null,
      cited_by_count: 0, is_oa: false, source_name: null,
    })),
  };
}

function renderPage(qc = new QueryClient({ defaultOptions: { queries: { retry: false } } })) {
  render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/author/A1"]}>
        <Routes><Route path="/author/:authorId" element={<AuthorPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return qc;
}

const paperCount = () => screen.queryAllByText(/^Paper \d+$/).length;

describe("AuthorPage", () => {
  it("shows an error with Retry, not 'not found', when the request fails", async () => {
    vi.mocked(getAuthor).mockRejectedValue(new Error("Network Error"));
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load this author/i);
    expect(screen.getByRole("button", { name: "Retry" })).toBeInTheDocument();
    expect(screen.queryByText(/author not found/i)).not.toBeInTheDocument();
  });

  it("shows 'not found' only for a successful empty response", async () => {
    vi.mocked(getAuthor).mockResolvedValue(null);
    renderPage();
    expect(await screen.findByText(/author not found/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("keeps loaded pages across a refetch, shows a retryable load-more error, and hides the button when done", async () => {
    vi.mocked(getAuthor).mockImplementation(async (_id, { offset = 0 } = {}) => {
      if (offset === 50) throw new Error("Network Error");
      return page(offset, 25);
    });
    const qc = renderPage();
    await waitFor(() => expect(paperCount()).toBe(25));

    await userEvent.click(screen.getByRole("button", { name: /load more \(35 remaining\)/i }));
    await waitFor(() => expect(paperCount()).toBe(50));

    // What a window refocus does once the data is stale.
    await qc.refetchQueries();
    expect(paperCount()).toBe(50);

    await userEvent.click(screen.getByRole("button", { name: /load more/i }));
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load more works/i);
    expect(paperCount()).toBe(50);

    vi.mocked(getAuthor).mockImplementation(async (_id, { offset = 0 } = {}) => page(offset, offset === 50 ? 10 : 25));
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    await waitFor(() => expect(paperCount()).toBe(60));
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /load more/i })).not.toBeInTheDocument();
  });
});
