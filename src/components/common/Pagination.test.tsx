import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, it, expect, vi } from "vitest";
import Pagination from "./Pagination";

describe("Pagination", () => {
  it("shows the range and page, and pages by pageSize", async () => {
    const onOffsetChange = vi.fn();
    render(<Pagination offset={50} pageSize={50} total={120} itemCount={50} onOffsetChange={onOffsetChange} onPageSizeChange={vi.fn()} />);
    expect(screen.getByText("51–100 of 120")).toBeInTheDocument();
    expect(screen.getByText("Page 2 of 3")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(onOffsetChange).toHaveBeenLastCalledWith(100);
    await userEvent.click(screen.getByRole("button", { name: /Prev/ }));
    expect(onOffsetChange).toHaveBeenLastCalledWith(0);
  });

  it("disables Next on the last page and offers no page size above 1,000", () => {
    render(<Pagination offset={100} pageSize={50} total={120} itemCount={20} onOffsetChange={vi.fn()} onPageSizeChange={vi.fn()} />);
    expect(screen.getByRole("button", { name: /Next/ })).toBeDisabled();
    const values = screen.getAllByRole("option").map((o) => Number((o as HTMLOptionElement).value));
    expect(Math.max(...values)).toBe(1000);
  });
});
