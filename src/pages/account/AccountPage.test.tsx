import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AccountPage from "./AccountPage";
import { useAuth } from "../../auth/useAuth";
import { exportMyData } from "../../api/auth";
import { ToastProvider } from "../../components/common/ToastProvider";
import type { AuthContextValue } from "../../auth/auth-context";

vi.mock("../../auth/useAuth");
vi.mock("../../api/auth");

function renderPage() {
  vi.mocked(useAuth).mockReturnValue({
    user: { id: "1", email: "a@b.com", name: "Ada", affiliation: null },
  } as unknown as AuthContextValue);
  render(
    <ToastProvider>
      <MemoryRouter>
        <AccountPage />
      </MemoryRouter>
    </ToastProvider>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  // jsdom has no object URLs.
  URL.createObjectURL = vi.fn(() => "blob:insyx");
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => vi.restoreAllMocks());

describe("AccountPage data export", () => {
  it("downloads the export as insyx-data.json", async () => {
    const blob = new Blob(["{}"], { type: "application/json" });
    vi.mocked(exportMyData).mockResolvedValue(blob);
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
      expect(this.download).toBe("insyx-data.json");
      expect(this.href).toBe("blob:insyx");
    });
    const user = renderPage();

    await user.click(screen.getByRole("button", { name: "Download my data" }));

    await waitFor(() => expect(click).toHaveBeenCalledTimes(1));
    expect(URL.createObjectURL).toHaveBeenCalledWith(blob);
    expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:insyx");
  });

  it("shows an error toast when the export fails", async () => {
    vi.mocked(exportMyData).mockRejectedValue(new Error("network"));
    vi.spyOn(console, "error").mockImplementation(() => {});
    const user = renderPage();

    await user.click(screen.getByRole("button", { name: "Download my data" }));

    expect(await screen.findByText("Couldn't download your data. Please try again.")).toBeInTheDocument();
  });
});
