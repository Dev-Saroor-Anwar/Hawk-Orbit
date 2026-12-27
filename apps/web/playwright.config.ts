import { defineConfig } from "@playwright/test";

const API_PORT = 8199;
const SITE_PORT = 3199;

/**
 * Browser tests: `pnpm test:browser`. They build the website, run it against a small made-up
 * API (tests/browser/fake-api.mjs) and can switch that API off, make it slow or empty it.
 */
export default defineConfig({
  testDir: "tests/browser",
  // The tests share one API and change how it behaves, so they run one after another.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [["list"], ["github"]] : "list",
  use: { baseURL: `http://localhost:${SITE_PORT}`, browserName: "chromium" },
  webServer: [
    {
      command: "node tests/browser/fake-api.mjs",
      port: API_PORT,
      reuseExistingServer: !process.env.CI,
      env: { PORT: String(API_PORT) },
    },
    {
      command: `pnpm build && pnpm start -p ${SITE_PORT}`,
      port: SITE_PORT,
      reuseExistingServer: !process.env.CI,
      timeout: 240_000,
      env: {
        NEXT_PUBLIC_API_URL: "/api",
        API_ORIGIN: `http://localhost:${API_PORT}`,
        API_PROXY_SECRET: "made-up-for-browser-tests",
      },
    },
  ],
});
