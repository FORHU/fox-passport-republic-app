import fs from "node:fs";
import path from "node:path";
import { test as setup, expect } from "@playwright/test";
import { signInViaAuthPage } from "./helpers/assertions";

const AUTH_DIR = path.resolve("e2e/.auth");
// No default: the test accounts' password is never committed. Checked inside
// each setup test so the public suites still run without it.
const PASSWORD = process.env.E2E_PASSWORD ?? "";

const ACCOUNTS = [
  {
    name: "citizen",
    email: process.env.E2E_CITIZEN_EMAIL || "user@example.com",
    file: path.join(AUTH_DIR, "citizen.json"),
  },
  {
    name: "multirole",
    email: process.env.E2E_MULTIROLE_EMAIL || "multirole@example.com",
    file: path.join(AUTH_DIR, "multirole.json"),
  },
  {
    name: "admin",
    email: process.env.E2E_ADMIN_EMAIL || "admin@example.com",
    file: path.join(AUTH_DIR, "admin.json"),
  },
] as const;

setup.beforeAll(() => {
  fs.mkdirSync(AUTH_DIR, { recursive: true });
});

for (const account of ACCOUNTS) {
  setup(`authenticate as ${account.name} (${account.email})`, async ({ page }) => {
    expect(
      PASSWORD,
      "E2E_PASSWORD is not set: export the test accounts' password to run the signed-in suites",
    ).not.toBe("");
    await signInViaAuthPage(page, account.email, PASSWORD);
    // Verify we landed on an authenticated page with a session cookie
    const cookies = await page.context().cookies();
    expect(cookies.length).toBeGreaterThan(0);
    await page.context().storageState({ path: account.file });
  });
}
