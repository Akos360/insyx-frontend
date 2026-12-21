import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ResearchToolbar from "./ResearchToolbar";
import {
  freezeResearch, listResearchShares, shareResearch, unfreezeResearch, unshareResearch, type ResearchDetail,
} from "../../api/research";

vi.mock("../../api/research", async () => {
  const actual = await vi.importActual<typeof import("../../api/research")>("../../api/research");
  return {
    ...actual,
    freezeResearch: vi.fn(), unfreezeResearch: vi.fn(), listResearchShares: vi.fn(),
    shareResearch: vi.fn(), unshareResearch: vi.fn(),
  };
});

const research = (over: Partial<ResearchDetail> = {}): ResearchDetail => ({
  id: "r1", name: "LLM survey", description: null, notes: null, filters: null, frozenAt: null, frozenCount: null,
  createdAt: "2026-01-01T00:00:00Z", updatedAt: "2026-01-02T00:00:00Z", role: "owner", ownerEmail: null, items: [],
  ...over,
});

function renderToolbar(r: ResearchDetail) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(<QueryClientProvider client={qc}><ResearchToolbar research={r} /></QueryClientProvider>);
}

// Same shape as an axios error carrying a NestJS body.
const apiError = (message: string) => Object.assign(new Error(message), { response: { data: { message } } });

describe("ResearchToolbar", () => {
  beforeEach(() => {
    vi.mocked(listResearchShares).mockResolvedValue([]);
    vi.mocked(freezeResearch).mockResolvedValue(research());
    vi.mocked(unfreezeResearch).mockResolvedValue(research());
  });
  afterEach(() => vi.restoreAllMocks());

  it("gives a viewer only the exports", () => {
    renderToolbar(research({ role: "viewer" }));
    expect(screen.getByRole("link", { name: /CSV/ })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /BibTeX/ })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Freeze/ })).not.toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Share/ })).not.toBeInTheDocument();
  });

  it("freezes a live pool without asking", async () => {
    renderToolbar(research());
    await userEvent.click(screen.getByRole("button", { name: /Freeze/ }));
    expect(freezeResearch).toHaveBeenCalledWith("r1");
  });

  it("unfreezes only after the user confirms", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValueOnce(false).mockReturnValueOnce(true);
    renderToolbar(research({ frozenAt: "2026-02-01T00:00:00Z", frozenCount: 10 }));
    await userEvent.click(screen.getByRole("button", { name: /Unfreeze/ }));
    expect(unfreezeResearch).not.toHaveBeenCalled();
    await userEvent.click(screen.getByRole("button", { name: /Unfreeze/ }));
    expect(unfreezeResearch).toHaveBeenCalledWith("r1");
    expect(confirm).toHaveBeenCalledTimes(2);
  });

  it("shows the server's message when freezing fails", async () => {
    vi.mocked(freezeResearch).mockRejectedValue(apiError("Pool too large to freeze"));
    renderToolbar(research());
    await userEvent.click(screen.getByRole("button", { name: /Freeze/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Pool too large to freeze");
  });

  it("shares with an email and stops sharing", async () => {
    vi.mocked(listResearchShares).mockResolvedValue([{ userId: "u2", email: "bob@x.com", name: "Bob" }]);
    vi.mocked(shareResearch).mockResolvedValue({ userId: "u3", email: "eve@x.com", name: null });
    vi.mocked(unshareResearch).mockResolvedValue();
    renderToolbar(research());
    await userEvent.click(screen.getByRole("button", { name: /Share/ }));
    expect(await screen.findByText("Bob (bob@x.com)")).toBeInTheDocument();

    const email = screen.getByLabelText("Email to share with");
    await userEvent.type(email, " eve@x.com {Enter}");
    expect(shareResearch).toHaveBeenCalledWith("r1", "eve@x.com");
    await waitFor(() => expect(email).toHaveValue(""));

    await userEvent.click(screen.getByRole("button", { name: "Stop sharing with bob@x.com" }));
    expect(unshareResearch).toHaveBeenCalledWith("r1", "u2");
  });

  it("shows why sharing failed", async () => {
    vi.mocked(shareResearch).mockRejectedValue(apiError("No account with this email"));
    renderToolbar(research());
    await userEvent.click(screen.getByRole("button", { name: /Share/ }));
    expect(await screen.findByText("Not shared with anyone.")).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText("Email to share with"), "nobody@x.com{Enter}");
    expect(await screen.findByRole("alert")).toHaveTextContent("No account with this email");
  });
});
