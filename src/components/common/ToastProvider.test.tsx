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
});
