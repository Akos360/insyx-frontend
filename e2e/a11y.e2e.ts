import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { email, logIn, password } from "./login";

const THEMES = ["light", "dark"] as const;

test("a11y: no WCAG 2 A/AA violations on the main pages, light and dark", async ({ page }) => {
  test.skip(!email || !password, "Set E2E_EMAIL and E2E_PASSWORD to run the e2e a11y test.");
  const found: string[] = [];

  async function check(name: string) {
    const result = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa"])
      // Google's sign-in button is a cross-origin iframe we can't change.
      .exclude('iframe[src*="accounts.google.com"]')
      .analyze();
    for (const v of result.violations) {
      found.push(`${name}: ${v.id} (${v.impact}) ${v.help}\n    ${v.nodes.map((n) => `${n.target.join(" ")}: ${n.any[0]?.message ?? ""}`).join("\n    ")}`);
    }
  }

  async function setTheme(theme: string) {
    await page.evaluate((t) => localStorage.setItem("app-theme", t), theme);
  }

  async function visit(path: string, ready: (p: Page) => Promise<void>) {
    await page.goto(path);
    await ready(page);
  }

  const heading = async (p: Page) => {
    await expect(p.getByRole("main").getByRole("heading", { level: 1 }).first()).toBeVisible();
  };

  await page.goto("/");
  for (const theme of THEMES) {
    await setTheme(theme);
    await visit("/", (p) => expect(p.getByLabel("Email")).toBeVisible());
    await check(`login [${theme}]`);
  }

  await logIn(page);
  for (const theme of THEMES) {
    await setTheme(theme);

    await visit("/search", async (p) => {
      await p.getByLabel("Query").fill("learning");
      await expect(p.locator("tbody tr").first().getByRole("link")).toBeVisible();
    });
    await check(`search [${theme}]`);

    await page.locator("tbody tr").first().getByRole("link").click();
    await heading(page);
    await check(`paper [${theme}]`);

    await visit("/globe", (p) => expect(p.locator("canvas.maplibregl-canvas")).toBeVisible());
    await check(`globe [${theme}]`);

    await visit("/graph", (p) => expect(p.locator(".graphPanel canvas").first()).toBeVisible());
    await check(`graph [${theme}]`);

    await visit("/research", heading);
    await check(`research [${theme}]`);

    await visit("/account", heading);
    await check(`account [${theme}]`);

    await visit("/settings", heading);
    await check(`settings [${theme}]`);

    await page.keyboard.press("Control+k");
    await page.getByRole("combobox").fill("lea");
    await expect(page.getByRole("group", { name: "Papers" })).toBeVisible();
    await check(`command menu [${theme}]`);
  }

  expect(found, found.join("\n")).toEqual([]);
});
