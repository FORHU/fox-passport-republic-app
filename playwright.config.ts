import { defineConfig, devices } from "@playwright/test";

const baseURL = process.env.E2E_BASE_URL || "https://dev.foxpassport.com";

export default defineConfig({
  testDir: "./e2e",
  fullyParallel: false,
  workers: 1,
  retries: 1,
  timeout: 45_000,
  expect: {
    timeout: 15_000,
  },
  reporter: [["list"], ["html", { open: "never" }]],
  use: {
    baseURL,
    trace: "on-first-retry",
    screenshot: "only-on-failure",
    viewport: { width: 1440, height: 900 },
  },
  projects: [
    {
      name: "setup",
      testMatch: /auth\.setup\.ts/,
    },
    {
      name: "public",
      testMatch: /01-public-discovery\.spec\.ts|02-auth-and-guards\.spec\.ts/,
      use: { ...devices["Desktop Chrome"] },
    },
    {
      name: "citizen",
      dependencies: ["setup"],
      testMatch: /03-citizen-features\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/citizen.json",
      },
    },
    {
      name: "multirole",
      dependencies: ["setup"],
      testMatch: /04-creator-multirole\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/multirole.json",
      },
    },
    {
      name: "admin",
      dependencies: ["setup"],
      testMatch: /05-admin-console\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        storageState: "e2e/.auth/admin.json",
      },
    },
    {
      name: "mobile-viewport",
      dependencies: ["setup"],
      testMatch: /06-mobile-viewport\.spec\.ts/,
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
        storageState: "e2e/.auth/citizen.json",
      },
    },
  ],
});
