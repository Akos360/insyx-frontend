import { useState } from "react";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect } from "vitest";
import SortableTh from "./SortableTh";
import { toggleSort, type SortSpec } from "../../utils/multiSort";

type Key = "year" | "citations";

// Same wiring as the list pages: onSort feeds toggleSort.
function Harness({ initial }: { initial: SortSpec<Key>[] }) {
  const [sorts, setSorts] = useState(initial);
  return (
    <table>
      <thead>
        <tr>
          <SortableTh className="searchTh" sortKey="year" sorts={sorts} onSort={(k, shift) => setSorts((p) => toggleSort(p, k, shift))}>Year</SortableTh>
          <SortableTh className="searchTh" sortKey="citations" sorts={sorts} onSort={(k, shift) => setSorts((p) => toggleSort(p, k, shift))}>Citations</SortableTh>
        </tr>
      </thead>
    </table>
  );
}

const th = (name: string) => screen.getByRole("columnheader", { name: new RegExp(name) });

describe("SortableTh", () => {
  it("sets aria-sort on the primary sort column only, and toggles it on click", async () => {
    render(<Harness initial={[{ key: "citations", dir: "desc" }]} />);
    expect(th("Citations")).toHaveAttribute("aria-sort", "descending");
    expect(th("Year")).toHaveAttribute("aria-sort", "none");
    await userEvent.click(screen.getByRole("button", { name: /Citations/ }));
    expect(th("Citations")).toHaveAttribute("aria-sort", "ascending");
  });

  it("plain click replaces the sort with that column", async () => {
    render(<Harness initial={[{ key: "citations", dir: "desc" }]} />);
    await userEvent.click(screen.getByRole("button", { name: /Year/ }));
    expect(th("Year")).toHaveAttribute("aria-sort", "descending");
    expect(th("Citations")).toHaveAttribute("aria-sort", "none");
  });

  it("Shift+click adds a second sort key (priority badges appear) without changing the primary", async () => {
    render(<Harness initial={[{ key: "citations", dir: "desc" }]} />);
    const user = userEvent.setup();
    await user.keyboard("{Shift>}");
    await user.click(screen.getByRole("button", { name: /Year/ }));
    await user.keyboard("{/Shift}");
    expect(th("Citations")).toHaveAttribute("aria-sort", "descending");
    expect(th("Year")).toHaveTextContent("2");
    expect(th("Citations")).toHaveTextContent("1");
  });

  it("Shift+Enter from the keyboard adds a second sort key too", async () => {
    render(<Harness initial={[{ key: "citations", dir: "desc" }]} />);
    const user = userEvent.setup();
    screen.getByRole("button", { name: /Year/ }).focus();
    await user.keyboard("{Shift>}{Enter}{/Shift}");
    expect(th("Citations")).toHaveAttribute("aria-sort", "descending");
    expect(th("Year")).toHaveTextContent("2");
  });
});
