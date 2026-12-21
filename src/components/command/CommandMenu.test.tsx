import { useState } from "react";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import CommandMenu from "./CommandMenu";
import { searchAuthors, searchInstitutions, searchWorks, type AuthorsPage, type WorksPage } from "../../api/works";

vi.mock("../../api/works", () => ({ searchWorks: vi.fn(), searchAuthors: vi.fn(), searchInstitutions: vi.fn() }));
const toggleTheme = vi.fn();
vi.mock("../../theme/useTheme", () => ({ useTheme: () => ({ toggleTheme }) }));

// jsdom has <dialog> but no showModal/close.
beforeAll(() => {
  HTMLDialogElement.prototype.showModal = function () { this.open = true; };
  HTMLDialogElement.prototype.close = function () {
    this.open = false;
    this.dispatchEvent(new Event("close"));
  };
});

function Where() {
  return <p data-testid="where">{useLocation().pathname}</p>;
}

function Harness() {
  const [open, setOpen] = useState(false);
  return <CommandMenu open={open} onOpenChange={setOpen} />;
}

function renderMenu() {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={["/explore"]}>
        <Harness />
        <Routes><Route path="*" element={<Where />} /></Routes>
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const options = () => within(screen.getByRole("listbox")).getAllByRole("option");

describe("CommandMenu", () => {
  beforeEach(() => {
    vi.mocked(searchWorks).mockResolvedValue({ items: [{ id: "W1", title: "Deep learning" }], total: 1 } as WorksPage);
    vi.mocked(searchAuthors).mockResolvedValue({ items: [{ author_id: "A1", display_name: "Ada Lovelace" }], total: 1 } as AuthorsPage);
    vi.mocked(searchInstitutions).mockResolvedValue([{ id: "I1", name: "STU", countryCode: "SK", workCount: 1, citationCount: 1 }]);
  });

  it("opens on Ctrl+K and closes on Escape", async () => {
    renderMenu();
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
    await userEvent.keyboard("{Control>}k{/Control}");
    const input = screen.getByRole("combobox");
    expect(input).toHaveFocus();
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("filters pages and opens the chosen one with Enter", async () => {
    renderMenu();
    await userEvent.keyboard("{Meta>}k{/Meta}");
    await userEvent.type(screen.getByRole("combobox"), "glo");
    expect(options().map((o) => o.textContent)).toEqual(["Globe"]);
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("where")).toHaveTextContent("/globe");
    expect(screen.queryByRole("combobox")).not.toBeInTheDocument();
  });

  it("moves the active option with the arrow keys, wrapping around", async () => {
    renderMenu();
    await userEvent.keyboard("{Control>}k{/Control}");
    const input = screen.getByRole("combobox");
    expect(options()[0]).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{ArrowDown}");
    expect(options()[1]).toHaveAttribute("aria-selected", "true");
    expect(input).toHaveAttribute("aria-activedescendant", options()[1].id);
    await userEvent.keyboard("{ArrowUp}{ArrowUp}");
    expect(options().at(-1)).toHaveAttribute("aria-selected", "true");
    await userEvent.keyboard("{Enter}");
    expect(screen.getByTestId("where")).toHaveTextContent("/search");
  });

  it("runs an action on click", async () => {
    renderMenu();
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.click(screen.getByRole("option", { name: "Toggle theme" }));
    expect(toggleTheme).toHaveBeenCalled();
  });

  it("shows live papers, authors and institutions after two typed characters", async () => {
    renderMenu();
    await userEvent.keyboard("{Control>}k{/Control}");
    await userEvent.type(screen.getByRole("combobox"), "d");
    await new Promise((r) => setTimeout(r, 300));
    expect(searchWorks).not.toHaveBeenCalled();
    await userEvent.type(screen.getByRole("combobox"), "e");
    expect(await screen.findByRole("option", { name: "Deep learning" })).toBeInTheDocument();
    expect(screen.getByRole("group", { name: "Authors" })).toHaveTextContent("Ada Lovelace");
    expect(screen.getByRole("group", { name: "Institutions" })).toHaveTextContent("STU");
    expect(searchWorks).toHaveBeenCalledWith({ search: "de", limit: 5 });
    await userEvent.click(screen.getByRole("option", { name: "Deep learning" }));
    await waitFor(() => expect(screen.getByTestId("where")).toHaveTextContent("/paper/W1"));
  });
});
