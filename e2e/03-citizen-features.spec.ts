import { test, expect } from "@playwright/test";
import {
  attachErrorCollectors,
  assertHealthyRoute,
} from "./helpers/assertions";

test.describe("03 — Citizen Authenticated Features (user@example.com)", () => {
  test("Passport, Achievements, Rewards, Leaderboard & Progress", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);

    for (const path of [
      "/passport",
      "/passport/achievements",
      "/passport/rewards",
      "/passport/leaderboard",
      "/progress",
    ]) {
      await assertHealthyRoute(page, path, collector);
    }
  });

  test("User profile, settings, and citizen sub-routes", async ({ page }) => {
    const collector = attachErrorCollectors(page);

    for (const path of [
      "/user",
      "/user/passport",
      "/user/achievements",
      "/user/rewards",
      "/user/leaderboard",
      "/user/settings",
    ]) {
      await assertHealthyRoute(page, path, collector);
    }
  });

  test("Republic Feed, Saved Posts, and Investments", async ({ page }) => {
    const collector = attachErrorCollectors(page);

    for (const path of ["/republic", "/republic/saved", "/republic/investments"]) {
      await assertHealthyRoute(page, path, collector);
    }
  });

  test("Wishlists / Favorites page loads cleanly", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/wishlists", collector);
  });

  test("Notifications page loads cleanly", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/notifications", collector);
  });

  test("Messages inbox loads cleanly", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/messages", collector);
  });

  test("Bookings and Reviews pages load cleanly", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/booking", collector);
    await assertHealthyRoute(page, "/reviews/select", collector);
  });

  test("Role application and Earn pages load cleanly", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    for (const path of [
      "/foxer/apply",
      "/venue-foxer/apply",
      "/foxer/apply-investor",
      "/earn/venue",
      "/earn/event",
      "/earn/provider",
    ]) {
      await assertHealthyRoute(page, path, collector);
    }
  });

  test("Citizen cannot access /admin console", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await page.goto("/admin", { waitUntil: "domcontentloaded" });
    await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => {});

    const finalPath = new URL(page.url()).pathname;
    const bodyText = await page.locator("body").innerText();
    expect(
      !finalPath.startsWith("/admin") ||
        /access denied|forbidden|unauthorized|not authorized/i.test(bodyText),
      `Citizen unexpectedly allowed on ${finalPath}`,
    ).toBe(true);
    collector.assertClean();
  });
});
