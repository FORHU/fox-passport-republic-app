import { test, expect } from "@playwright/test";
import {
  attachErrorCollectors,
  assertHealthyRoute,
} from "./helpers/assertions";

const ADMIN_SECTION_PATHS = [
  "/admin",
  "/admin/bookings",
  "/admin/citizens",
  "/admin/events",
  "/admin/needs-review",
  "/admin/categories",
  "/admin/venues",
  "/admin/map",
  "/admin/assets",
  "/admin/services",
  "/admin/disputes",
  "/admin/chargebacks",
  "/admin/payouts",
  "/admin/reports",
  "/admin/identity",
  "/admin/policies",
  "/admin/platform-fees",
  "/admin/promotions",
  "/admin/settings",
  "/admin/refunds",
];

test.describe("05 — Admin Console Features (admin@example.com)", () => {
  test("Admin Dashboard and primary management sections load cleanly", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    for (const path of ADMIN_SECTION_PATHS.slice(0, 10)) {
      await assertHealthyRoute(page, path, collector);
    }
  });

  test("Admin system, disputes, payouts, policies, and refunds sections load cleanly", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    for (const path of ADMIN_SECTION_PATHS.slice(10)) {
      await assertHealthyRoute(page, path, collector);
    }
  });

  test("Admin Citizens role assignment omits Event Coordinator button (api#463)", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/admin/citizens", collector);

    // Role controls live in a row's "Details" panel, and are hidden for the
    // admin's own row. Open rows until one shows them. Read-only: the staged
    // "Apply" buttons are never pressed.
    const detailsButtons = page.getByRole("button", { name: /^Details/ });
    const platformRoles = page
      .locator("p", { hasText: /^Platform roles$/ })
      .locator("xpath=following-sibling::div[1]");
    const rows = Math.min(await detailsButtons.count(), 5);
    for (let i = 0; i < rows; i++) {
      // Opening one row closes the last, so the first "Details" is always
      // the next unopened row.
      await detailsButtons.first().click();
      if (await platformRoles.isVisible()) break;
    }
    test.skip(
      !(await platformRoles.isVisible()),
      "No citizen row with role controls in the first 5 rows",
    );

    const roleButtons = platformRoles.getByRole("button");
    await expect(
      roleButtons.filter({ hasText: /^Provider Foxer$/ }),
    ).toHaveCount(1);
    await expect(
      roleButtons.filter({ hasText: /^Event Coordinator$/ }),
    ).toHaveCount(0);
    collector.assertClean();
  });
});
