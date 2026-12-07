import { test, expect } from "@playwright/test";
import {
  attachErrorCollectors,
  assertHealthyRoute,
} from "./helpers/assertions";

test.describe("06 — Mobile Responsive Viewport (390x844)", () => {
  const MOBILE_ROUTES = [
    "/",
    "/venues/map",
    "/packages",
    "/republic",
    "/passport",
    "/wishlists",
    "/notifications",
    "/messages",
    "/user",
  ];

  for (const route of MOBILE_ROUTES) {
    test(`renders ${route} cleanly without horizontal overflow`, async ({
      page,
    }) => {
      const collector = attachErrorCollectors(page);
      await assertHealthyRoute(page, route, collector);

      const overflow = await page.evaluate(() => {
        const doc = document.documentElement;
        return {
          scrollWidth: doc.scrollWidth,
          clientWidth: doc.clientWidth,
        };
      });
      expect(
        overflow.scrollWidth,
        `Horizontal overflow detected on ${route} (${overflow.scrollWidth}px > ${overflow.clientWidth}px)`,
      ).toBeLessThanOrEqual(overflow.clientWidth + 4);
    });
  }
});
