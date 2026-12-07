import { test, expect } from "@playwright/test";
import {
  attachErrorCollectors,
  assertHealthyRoute,
} from "./helpers/assertions";

test.describe("01 — Public Discovery, Catalog & Legal Pages", () => {
  test("Landing page renders hero, navigation, and featured discovery", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/", collector, {
      expectedText: /Fox\s*Passport/i,
    });
    const navLinks = page.locator("header a, nav a");
    expect(await navLinks.count()).toBeGreaterThan(0);
  });

  test("Search page loads and accepts a query", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/search", collector);

    const searchInput = page
      .locator('input[type="search"], input[placeholder*="Search" i], input[type="text"]')
      .first();
    await expect(searchInput).toBeVisible();
    await searchInput.fill("Manila");
    await searchInput.press("Enter");
    await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => {});
    collector.assertClean();
  });

  test("Categories page loads the All listing", async ({ page }) => {
    // `/categories` always falls back to type "all" (CategoriesClient), so it
    // shows the "All" experiences listing; the category card grid is never
    // rendered and there is no card to open from here.
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/categories", collector, {
      expectedText: /Explore the best experiences/i,
    });
  });

  test("Venues Map loads and opens a Venue detail page", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/venues/map", collector);

    // `hasNot` matches descendants, not the link itself: exclude the map
    // link in the selector so the first real venue link is picked.
    const venueLink = page
      .locator('a[href^="/venues/"]:not([href^="/venues/map"])')
      .first();
    test.skip((await venueLink.count()) === 0, "No venue links on /venues/map");
    const href = await venueLink.getAttribute("href");
    await assertHealthyRoute(page, href!, collector);
  });

  test("Packages / Events catalog loads and opens an Event detail page", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/packages", collector);

    const eventLink = page.locator('a[href^="/event/"]').first();
    test.skip((await eventLink.count()) === 0, "No event links on /packages");
    const href = await eventLink.getAttribute("href");
    await assertHealthyRoute(page, href!, collector);
  });

  test("Republic public feed loads cleanly", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/republic", collector);
  });

  test("Legal and compliance pages load without errors", async ({ page }) => {
    const collector = attachErrorCollectors(page);
    for (const legalPath of [
      "/terms",
      "/privacy",
      "/cookies",
      "/data-deletion",
    ]) {
      await assertHealthyRoute(page, legalPath, collector);
    }
  });
});
