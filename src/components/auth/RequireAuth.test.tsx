import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { describe, it, expect, vi } from "vitest";
import RequireAuth from "./RequireAuth";
import { useAuth } from "../../auth/useAuth";
import type { AuthContextValue } from "../../auth/auth-context";

vi.mock("../../auth/useAuth");

function mockAuthValue(overrides: Partial<AuthContextValue>): AuthContextValue {
  return {
    user: null,
    loading: false,
    login: vi.fn(),
    register: vi.fn(),
    logout: vi.fn(),
    logoutAll: vi.fn(),
    deleteAccount: vi.fn(),
    loginWithGoogle: vi.fn(),
    resetPassword: vi.fn(),
    updateProfile: vi.fn(),
    verifyEmail: vi.fn(),
    ...overrides,
  };
}

function HomeProbe() {
  const from = (useLocation().state as { from?: string } | null)?.from;
  return <div>home page{from ? ` from ${from}` : ""}</div>;
}

function renderAt(path: string) {
  return render(
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/" element={<HomeProbe />} />
        <Route element={<RequireAuth />}>
          <Route path="/settings" element={<div>settings page</div>} />
        </Route>
      </Routes>
    </MemoryRouter>,
  );
}

describe("RequireAuth", () => {
  it("shows a busy loading bar while the initial auth check runs", () => {
    vi.mocked(useAuth).mockReturnValue(mockAuthValue({ loading: true }));

    renderAt("/settings");
    expect(screen.getByRole("status", { name: "Checking your session" })).toHaveAttribute("aria-busy", "true");
    expect(screen.queryByText("settings page")).not.toBeInTheDocument();
  });

  it("redirects to / when not logged in", () => {
    vi.mocked(useAuth).mockReturnValue(mockAuthValue({}));

    renderAt("/settings?tab=x");
    expect(screen.getByText("home page from /settings?tab=x")).toBeInTheDocument();
  });

  it("renders the protected route when logged in", () => {
    vi.mocked(useAuth).mockReturnValue(
      mockAuthValue({ user: { id: "1", email: "a@b.com", name: null, affiliation: null } }),
    );

    renderAt("/settings");
    expect(screen.getByText("settings page")).toBeInTheDocument();
  });
});
