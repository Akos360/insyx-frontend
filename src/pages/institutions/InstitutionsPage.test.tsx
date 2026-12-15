import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach } from "vitest";
import InstitutionsPage from "./InstitutionsPage";
import { listInstitutions, getInstitutionsByCountry } from "../../api/works";

vi.mock("../../api/works", async () => {
  const actual = await vi.importActual<typeof import("../../api/works")>("../../api/works");
  return { ...actual, listInstitutions: vi.fn(), getInstitutionsByCountry: vi.fn() };
});
vi.mock("../../api/research", async () => {
  const actual = await vi.importActual<typeof import("../../api/research")>("../../api/research");
  return { ...actual, listResearch: vi.fn().mockResolvedValue([]) };
});

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter><InstitutionsPage /></MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("InstitutionsPage", () => {
  beforeEach(() => {
    vi.mocked(getInstitutionsByCountry).mockResolvedValue([
      { countryCode: "US", workCount: 10 },
      { countryCode: "SK", workCount: 5 },
    ]);
    vi.mocked(listInstitutions).mockResolvedValue({ items: [], total: 0, limit: 50, offset: 0 });
  });

  it("fetches with offset 0 on initial mount", async () => {
    renderPage();
    await waitFor(() => expect(listInstitutions).toHaveBeenCalledWith(
      expect.objectContaining({ offset: 0, limit: 50 }),
    ));
  });

  it("re-fetches with the debounced search term, not on every keystroke", async () => {
    renderPage();
    await waitFor(() => expect(listInstitutions).toHaveBeenCalledTimes(1));
    await userEvent.type(screen.getByPlaceholderText(/search/i), "Oxford");
    await waitFor(
      () => expect(listInstitutions).toHaveBeenLastCalledWith(expect.objectContaining({ search: "Oxford", offset: 0 })),
      { timeout: 2000 },
    );
    expect(listInstitutions).toHaveBeenCalledTimes(2);
  });

  it("resets offset to 0 when a filter changes after the user has paged forward", async () => {
    vi.mocked(listInstitutions).mockResolvedValue({ items: [], total: 500, limit: 50, offset: 0 });
    renderPage();
    await waitFor(() => expect(listInstitutions).toHaveBeenCalledTimes(1));
    await userEvent.click(await screen.findByText("Next"));
    await waitFor(() => expect(listInstitutions).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50 })));
    await userEvent.selectOptions(screen.getByLabelText(/country/i), "US");
    await waitFor(() => expect(listInstitutions).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, country: "US" })));
  });

  it("never fires a wasted request mixing the old offset with a newly-selected country", async () => {
    vi.mocked(listInstitutions).mockResolvedValue({ items: [], total: 500, limit: 50, offset: 0 });
    renderPage();
    await waitFor(() => expect(listInstitutions).toHaveBeenCalledTimes(1));
    await userEvent.click(await screen.findByText("Next"));
    await waitFor(() => expect(listInstitutions).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 50 })));
    await userEvent.selectOptions(screen.getByLabelText(/country/i), "US");
    await waitFor(() => expect(listInstitutions).toHaveBeenLastCalledWith(expect.objectContaining({ offset: 0, country: "US" })));
    expect(listInstitutions).not.toHaveBeenCalledWith(expect.objectContaining({ offset: 50, country: "US" }));
  });

  it("serves a remount with the same filters from cache instead of refetching", async () => {
    const qc = new QueryClient({ defaultOptions: { queries: { retry: false, staleTime: 2 * 60 * 1000 } } });
    const { unmount } = render(
      <QueryClientProvider client={qc}><MemoryRouter><InstitutionsPage /></MemoryRouter></QueryClientProvider>,
    );
    await waitFor(() => expect(listInstitutions).toHaveBeenCalledTimes(1));
    unmount();
    render(
      <QueryClientProvider client={qc}><MemoryRouter><InstitutionsPage /></MemoryRouter></QueryClientProvider>,
    );
    await waitFor(() => screen.getByText(/0 institution/i));
    expect(listInstitutions).toHaveBeenCalledTimes(1);
  });

  it("flips the sort direction from the toolbar button", async () => {
    renderPage();
    await waitFor(() => expect(listInstitutions).toHaveBeenCalledTimes(1));
    const btn = screen.getByRole("button", { name: "Sort ascending" });
    expect(btn).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(btn);
    await waitFor(() => expect(listInstitutions).toHaveBeenLastCalledWith(
      expect.objectContaining({ sortBy: "worksCount", sortDir: "asc" }),
    ));
    expect(btn).toHaveAttribute("aria-pressed", "true");
  });

  it("selects rows and offers adding them to a research", async () => {
    vi.mocked(listInstitutions).mockResolvedValue({
      items: [{ id: "I1", name: "Oxford", countryCode: "GB", workCount: 3, authorCount: 2, citationCount: 9 }],
      total: 1, limit: 50, offset: 0,
    } as Awaited<ReturnType<typeof listInstitutions>>);
    renderPage();
    await userEvent.click(await screen.findByRole("checkbox", { name: "Select Oxford" }));
    expect(screen.getByText("1 institution selected")).toBeInTheDocument();
    expect(screen.getByRole("checkbox", { name: "Select all institutions on this page" })).toBeChecked();
    expect(screen.getByRole("button", { name: /Add 1 to research/ })).toBeInTheDocument();
  });
});
