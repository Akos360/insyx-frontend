import { expect, type Page } from "@playwright/test";

export const email = process.env.E2E_EMAIL;
export const password = process.env.E2E_PASSWORD;

export async function logIn(page: Page) {
  await page.goto("/");
  await page.getByLabel("Email").fill(email!);
  // The label also holds the "Forgot password?" link, so match the input by name.
  await page.locator("input[name=password]").fill(password!);
  await page.getByRole("button", { name: "Login", exact: true }).click();
  await expect(page).toHaveURL(/\/explore$/);
  await expect(page.getByRole("complementary", { name: "Primary" })).toBeVisible();
}
