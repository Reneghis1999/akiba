import { defineConfig, devices } from "@playwright/test";

/**
 * End-to-end tests against a running AKIBA stack (docker compose up).
 *   AKIBA_ADMIN_EMAIL=… AKIBA_ADMIN_PASSWORD=… npm run test:e2e
 * They create real clients and transactions, which cannot be deleted: never point
 * AKIBA_URL at a production server.
 */
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  retries: 0,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [["list"]],
  use: {
    ...devices["Desktop Chrome"],
    baseURL: process.env.AKIBA_URL ?? "http://localhost:3000",
    locale: "fr-FR",
    timezoneId: "Africa/Lome",
    acceptDownloads: true,
    screenshot: "only-on-failure",
  },
  projects: [
    // Signs in once and shares the session: sign-in attempts are limited per account.
    { name: "setup", testMatch: "session.setup.ts" },
    { name: "akiba", testMatch: "*.spec.ts", dependencies: ["setup"] },
  ],
});
