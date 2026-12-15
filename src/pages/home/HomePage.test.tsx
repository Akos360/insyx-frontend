import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import HomePage from "./HomePage";
import { useAuth } from "../../auth/useAuth";
import { useTheme } from "../../theme/useTheme";
import type { AuthContextValue } from "../../auth/auth-context";
import type { ThemeContextValue } from "../../theme/theme-context";

vi.mock("../../auth/useAuth");
vi.mock("../../theme/useTheme");

describe("HomePage register", () => {
  it("sends the optional name, trimmed", async () => {
    const register = vi.fn().mockResolvedValue({ verificationRequired: true, email: "a@b.com" });
    vi.mocked(useAuth).mockReturnValue({ user: null, loading: false, register } as unknown as AuthContextValue);
    vi.mocked(useTheme).mockReturnValue({ theme: "dark", toggleTheme: vi.fn() } as unknown as ThemeContextValue);
    const user = userEvent.setup();

    const { container } = render(
      <MemoryRouter>
        <HomePage />
      </MemoryRouter>,
    );
    await user.click(screen.getByRole("button", { name: "Register" }));
    await user.type(screen.getByLabelText("Name (optional)"), "  Ada Lovelace ");
    await user.type(screen.getByLabelText("Email"), "a@b.com");
    const [password, confirm] = container.querySelectorAll<HTMLInputElement>("input[autocomplete='new-password']");
    await user.type(password, "long-password-1");
    await user.type(confirm, "long-password-1");
    await user.click(screen.getByRole("button", { name: "Register" }));

    expect(register).toHaveBeenCalledWith({
      email: "a@b.com",
      password: "long-password-1",
      website: "",
      name: "Ada Lovelace",
    });
    expect(document.title).toBe("Login · Insyx");
  });
});
