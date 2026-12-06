import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, it, vi } from "vitest";
import Navbar from "./Navbar";
import { useAuth } from "../../auth/useAuth";
import type { AuthContextValue } from "../../auth/auth-context";

vi.mock("../../auth/useAuth");
vi.mocked(useAuth).mockReturnValue({ user: null } as unknown as AuthContextValue);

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
    ["/unknown", "Insyx"],
  ])("%s shows %s", (path, title) => {
    render(
      <MemoryRouter initialEntries={[path]}>
        <Navbar onOpenMobileNav={() => {}} />
      </MemoryRouter>,
    );
    expect(screen.getByRole("heading", { level: 1 })).toHaveTextContent(title);
  });
});
