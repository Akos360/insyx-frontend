import { act, renderHook } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { useRowSelection } from "./useRowSelection";

const rows = [{ id: "a", label: "A" }, { id: "b", label: "B" }];

describe("useRowSelection", () => {
  it("toggles single rows and keeps their labels", () => {
    const { result } = renderHook(() => useRowSelection());
    act(() => result.current.toggle("a", "A"));
    expect([...result.current.selected]).toEqual([["a", "A"]]);
    act(() => result.current.toggle("a", "A"));
    expect(result.current.selected.size).toBe(0);
  });

  it("selects the whole page, then unselects it only when all rows are selected", () => {
    const { result } = renderHook(() => useRowSelection());
    act(() => result.current.toggle("a", "A"));
    act(() => result.current.togglePage(rows));
    expect([...result.current.selected.keys()]).toEqual(["a", "b"]);
    act(() => result.current.togglePage(rows));
    expect(result.current.selected.size).toBe(0);
  });

  it("keeps rows from other pages when toggling this page", () => {
    const { result } = renderHook(() => useRowSelection());
    act(() => result.current.toggle("z", "Z"));
    act(() => result.current.togglePage(rows));
    act(() => result.current.togglePage(rows));
    expect([...result.current.selected.keys()]).toEqual(["z"]);
  });
});
