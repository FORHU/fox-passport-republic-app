import { test, expect } from "@playwright/test";
import {
  attachErrorCollectors,
  assertHealthyRoute,
} from "./helpers/assertions";

test.describe("02 — Authentication UI & Route Guards", () => {
  test("Auth page renders Login, Forgot Password, and Sign Up views", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/auth", collector);

    const emailInput = page.locator('input[type="email"]:visible').first();
    await expect(emailInput).toBeVisible();

    const forgotBtn = page
      .locator("button:visible")
      .filter({ hasText: /Forgot password/i })
      .first();
    await expect(forgotBtn).toBeVisible();
    await forgotBtn.click();
    const backBtn = page
      .locator("button:visible")
      .filter({ hasText: /Back to Log in/i })
      .first();
    await expect(backBtn).toBeVisible();
    await backBtn.click();
    await expect(emailInput).toBeVisible();

    collector.assertClean();
  });

  test("Login form blocks empty submit without server error", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    await assertHealthyRoute(page, "/auth", collector);

    const submitBtn = page
      .locator('button[type="submit"]:visible')
      .filter({ hasText: /Log\s*In/i })
      .first();
    await expect(submitBtn).toBeVisible();
    const loginRequests: string[] = [];
    page.on("request", (req) => {
      if (req.method() === "POST" && /sign-in|login/i.test(req.url())) {
        loginRequests.push(req.url());
      }
    });
    await submitBtn.click();

    // The empty form must be stopped in the browser: either the native
    // `required` check or the form's own validation message.
    const emailInput = page.locator('input[type="email"]:visible').first();
    const blockedNatively = await emailInput.evaluate(
      (el) => !(el as HTMLInputElement).checkValidity(),
    );
    if (!blockedNatively) {
      await expect(
        page.getByText(/email.*(required|invalid)|enter.*email/i).first(),
      ).toBeVisible();
    }
    // Give a redirect or request time to happen before checking none did.
    await page.waitForTimeout(1_500);
    expect(new URL(page.url()).pathname).toMatch(/^\/auth/);
    expect(loginRequests, "Empty form sent a sign-in request").toEqual([]);
    collector.assertClean();
  });

  test("Protected routes block unauthenticated visitors cleanly", async ({
    page,
  }) => {
    const collector = attachErrorCollectors(page);
    for (const protectedPath of [
      "/admin",
      "/creator-dashboard",
      "/user/settings",
      "/messages",
    ]) {
      collector.reset();
      const res = await page.goto(protectedPath, {
        waitUntil: "domcontentloaded",
      });
      expect(res).not.toBeNull();
      expect(res!.status()).toBeLessThan(500);
      await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => {});

      const finalPath = new URL(page.url()).pathname;
      const bodyText = await page.locator("body").innerText();
      // Either redirected away from the protected route (to /auth or /) or shows an auth gate
      const isRedirected = finalPath !== protectedPath;
      const showsAuthGate = /log in|sign in|unauthorized|access denied/i.test(
        bodyText,
      );
      expect(
        isRedirected || showsAuthGate,
        `Protected route ${protectedPath} was accessible unauthenticated at ${finalPath}`,
      ).toBe(true);
      collector.assertClean();
    }
  });
});

for (const width of [1280, 390]) {
  test.describe(`Sign-in initialization at ${width}px`, () => {
    test.use({ viewport: { width, height: 900 } });

    test("requires JavaScript to accept credentials", async ({ browser, baseURL }) => {
      const context = await browser.newContext({
        baseURL,
        javaScriptEnabled: false,
        viewport: { width, height: 900 },
      });
      try {
        const page = await context.newPage();
        const response = await page.goto("/auth");
        expect(response?.status()).toBe(200);
        await expect(page.locator('input[autocomplete="current-password"]:enabled')).toHaveCount(0);
        await expect(page.locator('input[name="email"]:enabled')).toHaveCount(0);
      } finally {
        await context.close();
      }
    });

    test("enables sign-in once the client is ready", async ({ page }) => {
      let releaseScripts = () => {};
      const scriptsReady = new Promise<void>((resolve) => {
        releaseScripts = resolve;
      });
      await page.route("**/*", async (route) => {
        if (route.request().resourceType() === "script") await scriptsReady;
        await route.continue();
      });
      const form = page.locator("form:visible").filter({
        has: page.locator('input[autocomplete="current-password"]'),
      });
      const submit = form.locator('button[type="submit"]');

      try {
        await page.goto("/auth", { waitUntil: "commit" });
        await expect(form).toHaveAttribute("method", "post");
        await expect(form.locator('input[type="email"]')).toBeDisabled();
        await expect(form.locator('input[autocomplete="current-password"]')).toBeDisabled();
        await expect(submit).toBeDisabled();
      } finally {
        releaseScripts();
      }

      await expect(form.locator('input[type="email"]')).toBeEnabled();
      await expect(form.locator('input[autocomplete="current-password"]')).toBeEnabled();
      await expect(submit).toBeEnabled();
    });
  });
}
