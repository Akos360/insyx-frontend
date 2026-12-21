import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Navbar from "./Navbar";
import { useAuth } from "../../auth/useAuth";
import { useTheme } from "../../theme/useTheme";
import type { AuthContextValue } from "../../auth/auth-context";
import type { ThemeContextValue } from "../../theme/theme-context";

vi.mock("../../auth/useAuth");
vi.mock("../../theme/useTheme");
vi.mocked(useAuth).mockReturnValue({ user: null } as unknown as AuthContextValue);
vi.mocked(useTheme).mockReturnValue({ theme: "dark", toggleTheme: vi.fn() } as unknown as ThemeContextValue);

describe("Navbar title", () => {
  it.each([
    ["/explore", "Overview"],
    ["/explore-net", "Explore Net"],
    ["/search", "Search"],
    ["/authors", "Authors"],
    ["/author/A123", "Author"],
    ["/institutions", "Institutions"],
    ["/institution/I42", "Institution"],
    ["/graph", "Graph"],
    ["/graph/citations-by-year", "Graph"],
    ["/paper/W1", "Paper"],
    ["/globe", "Globe"],
    ["/settings", "Settings"],
    ["/account", "Profile"],
    ["/research/R1", "Research"],
    ["/unknown", "Insyx"],
  ])("%s shows %s", (path, title) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Navbar onOpenMobileNav={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
    expect(document.title).toBe(title === "Insyx" ? "Insyx" : `${title} · Insyx`);
  });
});

describe("Navbar theme toggle", () => {
  it("offers the opposite of the current theme", () => {
    render(
      <MemoryRouter>
        <Navbar onOpenMobileNav={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("button", { name: "Switch to light mode" })).toBeInTheDocument();
  });
});

describe("Navbar command menu trigger", () => {
  it("shows the shortcut and opens the menu", () => {
    const onOpen = vi.fn();
    render(
      <MemoryRouter>
        <Navbar onOpenMobileNav={() => {}} onOpenCommandMenu={onOpen} />
      </MemoryRouter>,
    );
    const trigger = screen.getByRole("button", { name: /Jump to/ });
    expect(trigger).toHaveTextContent("Ctrl K");
    trigger.click();
    expect(onOpen).toHaveBeenCalled();
  });
});
