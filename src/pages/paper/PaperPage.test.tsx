import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import PaperPage from "./PaperPage";
import { getWork, getWorkCoAuthors, getWorkTopics, type WorkDetail } from "../../api/works";

vi.mock("../../api/works", async () => {
  const actual = await vi.importActual<typeof import("../../api/works")>("../../api/works");
  return { ...actual, getWork: vi.fn(), getWorkCoAuthors: vi.fn(), getWorkTopics: vi.fn() };
});

const PAPER = {
  id: "W1",
  title: "A Test Paper",
  publication_year: 2020,
  publication_date: "2020-05-01",
  cited_by_count: 3,
  authors: "Doe, Jane",
  doi: null,
} as unknown as WorkDetail;

function renderPage() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={["/paper/W1"]}>
        <Routes><Route path="/paper/:id" element={<PaperPage />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe("PaperPage", () => {
  beforeEach(() => {
    vi.mocked(getWorkCoAuthors).mockResolvedValue([]);
    vi.mocked(getWorkTopics).mockResolvedValue([]);
  });

  it("shows an error with Retry, not 'not found', when the request fails", async () => {
    vi.mocked(getWork).mockRejectedValueOnce(new Error("Network Error")).mockResolvedValue(PAPER);
    renderPage();
    expect(await screen.findByRole("alert")).toHaveTextContent(/couldn't load this paper/i);
    expect(screen.queryByText(/paper not found/i)).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Retry" }));
    expect(await screen.findByRole("heading", { name: "A Test Paper" })).toBeInTheDocument();
  });

  it("shows 'not found' only for a successful empty response", async () => {
    vi.mocked(getWork).mockResolvedValue(null as unknown as WorkDetail);
    renderPage();
    expect(await screen.findByText(/paper not found/i)).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  describe("Copy BibTeX without the Clipboard API (plain http)", () => {
    const originalClipboard = Object.getOwnPropertyDescriptor(navigator, "clipboard");
    beforeEach(() => {
      vi.mocked(getWork).mockResolvedValue(PAPER);
      Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true });
    });
    afterEach(() => {
      if (originalClipboard) Object.defineProperty(navigator, "clipboard", originalClipboard);
      else delete (navigator as { clipboard?: unknown }).clipboard;
    });

    it("falls back to execCommand('copy') and confirms", async () => {
      const exec = vi.fn(() => true);
      document.execCommand = exec;
      renderPage();
      await userEvent.click(await screen.findByRole("button", { name: /show bibtex/i }));
      await userEvent.click(screen.getByRole("button", { name: "Copy" }));
      expect(exec).toHaveBeenCalledWith("copy");
      expect(await screen.findByText("Copied!")).toBeInTheDocument();
    });

    it("selects the BibTeX and explains how to copy by hand when the fallback fails too", async () => {
      document.execCommand = vi.fn(() => false);
      renderPage();
      await userEvent.click(await screen.findByRole("button", { name: /show bibtex/i }));
      await userEvent.click(screen.getByRole("button", { name: "Copy" }));
      expect(await screen.findByRole("status")).toHaveTextContent(/press ctrl\+c/i);
      await waitFor(() => expect(window.getSelection()?.toString()).toContain("A Test Paper"));
      expect(screen.queryByText("Copied!")).not.toBeInTheDocument();
    });
  });
});
