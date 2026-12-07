import { test, expect } from "@playwright/test";
import {
  attachErrorCollectors,
  assertHealthyRoute,
} from "./helpers/assertions";

test.describe("04 — Creator & Multi-Role Foxer Features (multirole@example.com)", () => {
  test("Creator Dashboard overview and core management pages", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);

    for (const path of [
      "/creator-dashboard",
      "/creator-dashboard/venues",
      "/creator-dashboard/events",
      "/creator-dashboard/services",
      "/creator-dashboard/assets",
    ]) {
      await assertHealthyRoute(page, path, collector);
    }
  });

  test("Creator operations: earnings, promotions, team, partnerships, check-in, calendar", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);

    for (const path of [
      "/creator-dashboard/earnings",
      "/creator-dashboard/promotions",
      "/creator-dashboard/team",
      "/creator-dashboard/partnerships",
      "/creator-dashboard/check-in",
      "/creator-dashboard/calendar",
    ]) {
      await assertHealthyRoute(page, path, collector);
    }
  });

  test("Venue Studio edit & in-context Preview modal works if a venue exists", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/creator-dashboard/venues", collector);

    const editLink = page.locator('a[href*="/creator-dashboard/venues/"][href$="/edit"]').first();
    test.skip((await editLink.count()) === 0, "Test account has no venue to edit");
    const href = await editLink.getAttribute("href");
    await assertHealthyRoute(page, href!, collector);

    const previewBtn = page.getByRole("button", { name: /Preview/i }).first();
    await expect(previewBtn).toBeVisible();
    await previewBtn.click();
    const closeBtn = page.getByRole("button", { name: /Close Preview/i }).first();
    await expect(closeBtn).toBeVisible();
    await closeBtn.click();
    await expect(closeBtn).toBeHidden();
    collector.assertClean();
  });

  test("Creation studios and Foxer hubs load cleanly", async ({ page }) => {
    const collector = attachErrorCollectors(page);

    for (const path of [
      "/venue-foxer",
      "/venue-foxer/create-venue",
      "/foxer/create-event",
      "/foxer/create-service",
      "/foxer/create-listing",
      "/foxer/affiliations",
      "/foxer/marketplace-requests",
      "/kyc",
      "/scanner",
    ]) {
      await assertHealthyRoute(page, path, collector);
    }
  });
});
