import { defineConfig, devices } from "@playwright/test";

// CI builds the employee app (static export) and serves it under /track-your-sales/.
const baseURL = process.env.E2E_BASE_URL ?? "http://localhost:3000/track-your-sales/";

export default defineConfig({
  testDir: "./e2e",
  timeout: 60_000,
  retries: 0,
  reporter: [["list"]],
  use: {
    baseURL,
    locale: "ar-EG",
    timezoneId: "Africa/Cairo",
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "mobile", use: { ...devices["Pixel 7"], locale: "ar-EG", timezoneId: "Africa/Cairo" } },
  ],
});
