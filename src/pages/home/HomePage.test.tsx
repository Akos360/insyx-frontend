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

// Opens register mode and fills every field except the terms checkbox.
async function fillRegisterForm(register: ReturnType<typeof vi.fn>) {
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
  return user;
}

describe("HomePage register", () => {
  it("sends the optional name, trimmed, and the accepted terms", async () => {
    const register = vi.fn().mockResolvedValue({ verificationRequired: true, email: "a@b.com" });
    const user = await fillRegisterForm(register);
    await user.click(screen.getByRole("checkbox", { name: /I agree to the Terms of use and Privacy policy/ }));
    await user.click(screen.getByRole("button", { name: "Register" }));

    expect(register).toHaveBeenCalledWith({
      email: "a@b.com",
      password: "long-password-1",
      website: "",
      name: "Ada Lovelace",
      acceptTerms: true,
    });
    expect(document.title).toBe("Login · Insyx");
  });

  it("blocks registration until the terms are accepted", async () => {
    const register = vi.fn();
    const user = await fillRegisterForm(register);
    await user.click(screen.getByRole("button", { name: "Register" }));

    expect(register).not.toHaveBeenCalled();
    expect(screen.getByRole("alert")).toHaveTextContent("Please accept the Terms of use and Privacy policy.");
  });

  it("links the terms and privacy pages from the checkbox", async () => {
    await fillRegisterForm(vi.fn());
    expect(screen.getByRole("link", { name: "Terms of use" })).toHaveAttribute("href", "/terms");
    expect(screen.getByRole("link", { name: "Privacy policy" })).toHaveAttribute("href", "/privacy");
  });
});
