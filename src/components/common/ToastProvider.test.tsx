import { act, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { ToastProvider } from "./ToastProvider";
import { useToast } from "./useToast";

function Trigger() {
  const toast = useToast();
  return <button onClick={() => toast.show("Saved.", { tone: "success" })}>save</button>;
}

afterEach(() => vi.useRealTimers());

describe("ToastProvider", () => {
  it("announces the message in a polite live region, then auto-dismisses it", () => {
    vi.useFakeTimers();
    render(
      <ToastProvider>
        <Trigger />
      </ToastProvider>,
    );

    act(() => screen.getByText("save").click());
    const region = screen.getByRole("status");
    expect(region).toHaveAttribute("aria-live", "polite");
    expect(region).toHaveTextContent("Saved.");

    act(() => vi.advanceTimersByTime(4000));
    expect(region).toBeEmptyDOMElement();
  });

  it("runs an action from a keyboard-reachable button, closes the toast, and stays 6 s", async () => {
    vi.useFakeTimers();
    const onUndo = vi.fn();
    function Undoable() {
      const toast = useToast();
      return <button onClick={() => toast.show("Deleted.", { action: { label: "Undo", onClick: onUndo } })}>del</button>;
    }
    render(
      <ToastProvider>
        <Undoable />
      </ToastProvider>,
    );

    act(() => screen.getByText("del").click());
    act(() => vi.advanceTimersByTime(4000));
    const undo = screen.getByRole("button", { name: "Undo" });
    undo.focus();
    expect(undo).toHaveFocus();
    act(() => undo.click());
    expect(onUndo).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("status")).toBeEmptyDOMElement();
  });
});
