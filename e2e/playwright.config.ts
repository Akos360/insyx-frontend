import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  // Not *.spec.ts: Vitest's default include would pick that up as a unit test.
  testMatch: "*.e2e.ts",
  outputDir: "../test-results",
  reporter: [["list"], ["html", { outputFolder: "../playwright-report", open: "never" }]],
  workers: 1,
  retries: 1,
  // Trino queries take seconds each; a cold Trino needs 30s+ for the first ones.
  timeout: 300_000,
  expect: { timeout: 90_000 },
  use: {
    // 127.0.0.1, not localhost: localhost hits Docker's broken IPv6 relay on this machine.
    baseURL: process.env.E2E_BASE_URL ?? "http://127.0.0.1:8081",
    // The app's service worker can serve stale bundles; a fresh context plus this starts clean.
    serviceWorkers: "block",
    trace: "on-first-retry",
    viewport: { width: 1440, height: 900 },
  },
  projects: [{ name: "chromium", use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } } }],
});
