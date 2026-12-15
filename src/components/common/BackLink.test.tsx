import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Link, MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, expect, it } from "vitest";
import BackLink from "./BackLink";

function renderRoutes() {
  return render(
    <MemoryRouter initialEntries={["/author/A1"]}>
      <Routes>
        <Route path="/authors" element={<Link to="/author/A1">open author</Link>} />
        <Route path="/author/:id" element={<BackLink fallback="/authors" label="Back" />} />
      </Routes>
    </MemoryRouter>,
  );
}

describe("BackLink", () => {
  it("links to the fallback when the page was opened directly", () => {
    renderRoutes();
    expect(screen.getByRole("link", { name: "Back" })).toHaveAttribute("href", "/authors");
  });

  it("goes back in history after in-app navigation", async () => {
    const user = userEvent.setup();
    renderRoutes();
    await user.click(screen.getByRole("link", { name: "Back" }));
    await user.click(screen.getByText("open author"));
    expect(screen.getByRole("button", { name: "Back" })).toBeInTheDocument();
  });
});
