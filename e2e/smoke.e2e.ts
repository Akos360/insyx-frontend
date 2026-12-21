import { expect, test } from "@playwright/test";
import { email, logIn, password } from "./login";

test("smoke: login, search, paper, research, globe, graph", async ({ page }) => {
  test.skip(!email || !password, "Set E2E_EMAIL and E2E_PASSWORD to run the e2e smoke test.");

  let loggedIn = false;
  const errors: string[] = [];
  page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));
  page.on("console", (msg) => {
    if (msg.type() !== "error") return;
    const url = msg.location().url;
    // The logged-out /auth/me probe answers 401 before login; that one is expected.
    if (!loggedIn && msg.text().includes("401")) return;
    // Google's sign-in iframe answers 403 when this origin isn't on the OAuth client; not our code.
    if (url.startsWith("https://accounts.google.com/") || url.startsWith("https://ssl.gstatic.com/")) return;
    errors.push(`console: ${msg.text()} (${url})`);
  });

  await test.step("log in", async () => {
    await logIn(page);
    loggedIn = true;
  });

  let paperTitle = "";
  await test.step("search and open a paper", async () => {
    await page.goto("/search");
    await page.getByLabel("Query").fill("learning");
    const firstRow = page.locator("tbody tr").first().getByRole("link");
    await expect(firstRow).toBeVisible();
    await firstRow.click();
    await expect(page).toHaveURL(/\/paper\//);
    // The banner also has an h1 (the page name), so look inside main.
    const heading = page.getByRole("main").getByRole("heading", { level: 1 });
    await expect(heading).not.toBeEmpty();
    paperTitle = (await heading.textContent())!.trim();
  });

  const researchName = `e2e-${Date.now()}`;
  let researchId = "";
  try {
    await test.step("add the paper to a new research", async () => {
      await page.getByRole("button", { name: "Add to research" }).click();
      const dialog = page.getByRole("dialog", { name: "Add to research" });
      await dialog.getByLabel("New research name").fill(researchName);
      await dialog.getByRole("button", { name: "Create" }).click();
      const open = dialog.getByRole("listitem").filter({ hasText: researchName }).getByRole("link", { name: "open" });
      await expect(open).toBeVisible();
      researchId = (await open.getAttribute("href"))!.split("/").pop()!;
      await open.click();
      await expect(page.getByRole("textbox", { name: "Research name" })).toHaveValue(researchName);
      await page.getByRole("navigation", { name: "Research sections" }).getByRole("button", { name: "Papers" }).click();
      await expect(page.getByRole("link", { name: paperTitle, exact: true })).toBeVisible();
    });

    await test.step("delete the research", async () => {
      // No confirm dialog: the list hides it at once and the DELETE goes out when the undo toast runs out.
      const deleted = page.waitForResponse((r) => r.request().method() === "DELETE" && r.url().endsWith(`/research/${researchId}`));
      await page.getByRole("button", { name: "Delete" }).click();
      await expect(page).toHaveURL(/\/research$/);
      await expect(page.getByRole("status")).toContainText("Research deleted.");
      await expect(page.getByRole("link", { name: researchName })).toHaveCount(0);
      expect((await deleted).ok()).toBe(true);
      researchId = "";
    });
  } finally {
    // UI cleanup didn't run (earlier failure): delete through the API with the same session.
    if (researchId) await page.request.delete(`/v1/research/${researchId}`);
  }

  await test.step("globe renders a canvas", async () => {
    await page.goto("/globe");
    const canvas = page.locator("canvas.maplibregl-canvas");
    await expect(canvas).toBeVisible();
    const box = await canvas.boundingBox();
    expect(box!.width).toBeGreaterThan(0);
    expect(box!.height).toBeGreaterThan(0);
  });

  await test.step("graph renders a chart", async () => {
    await page.goto("/graph");
    await expect(page.locator(".graphPanel canvas").first()).toBeVisible();
  });

  expect(errors).toEqual([]);
});
