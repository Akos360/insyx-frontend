import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { describe, it, expect, vi, beforeEach } from "vitest";
import AddToResearchButton from "./AddToResearchButton";
import { addResearchItem, createResearch, listResearch } from "../../api/research";

vi.mock("../../api/research", () => ({
  listResearch: vi.fn(),
  addResearchItem: vi.fn(),
  createResearch: vi.fn(),
}));

function renderButton() {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter>
        <AddToResearchButton kind="work" refId="W42" label="A paper" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const summary = {
  id: "r1", name: "LLM survey", description: null, notes: null, filters: null,
  frozenAt: null, frozenCount: null, role: "owner" as const, ownerEmail: null,
  createdAt: "", updatedAt: "", counts: { work: 0, author: 0, institution: 0 },
};

describe("AddToResearchButton", () => {
  beforeEach(() => {
    vi.mocked(listResearch).mockResolvedValue([summary]);
    vi.mocked(addResearchItem).mockResolvedValue({} as never);
  });

  it("does not load the list until opened", () => {
    renderButton();
    expect(listResearch).not.toHaveBeenCalled();
  });

  it("adds the item to the chosen research and marks it added", async () => {
    const user = userEvent.setup();
    renderButton();
    await user.click(screen.getByRole("button", { name: /add to research/i }));
    await user.click(await screen.findByRole("button", { name: /LLM survey/ }));
    await waitFor(() => expect(addResearchItem).toHaveBeenCalledWith("r1", { kind: "work", refId: "W42", label: "A paper" }));
    expect(await screen.findByLabelText("Added")).toBeInTheDocument();
  });

  it("creates a new research with the item in it", async () => {
    vi.mocked(createResearch).mockResolvedValue({ ...summary, id: "r2", name: "Fresh" });
    const user = userEvent.setup();
    renderButton();
    await user.click(screen.getByRole("button", { name: /add to research/i }));
    await user.type(await screen.findByLabelText("New research name"), "Fresh");
    await user.click(screen.getByRole("button", { name: "Create" }));
    await waitFor(() => expect(createResearch).toHaveBeenCalledWith({ name: "Fresh" }));
    expect(addResearchItem).toHaveBeenCalledWith("r2", { kind: "work", refId: "W42", label: "A paper" });
  });

  it("does not offer research that is only shared with me (read-only)", async () => {
    vi.mocked(listResearch).mockResolvedValue([summary, { ...summary, id: "r9", name: "Klarak's", role: "viewer" }]);
    const user = userEvent.setup();
    renderButton();
    await user.click(screen.getByRole("button", { name: /add to research/i }));
    await screen.findByRole("button", { name: /LLM survey/ });
    expect(screen.queryByRole("button", { name: /Klarak/ })).toBeNull();
  });
});
