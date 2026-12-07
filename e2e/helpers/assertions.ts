import { expect, test, type Page, type Response } from "@playwright/test";

/** True when the running project signs in through a saved storage state. */
function isAuthenticatedProject(): boolean {
  return Boolean(test.info().project.use.storageState);
}

export interface ErrorCollector {
  pageErrors: string[];
  serverErrors: string[];
  assertClean: () => void;
  reset: () => void;
}

const IGNORED_PAGE_ERROR_PATTERNS = [
  /WebGL/i,
  /mapbox/i,
  /Cesium/i,
  /ResizeObserver loop/i,
];

export function attachErrorCollectors(page: Page): ErrorCollector {
  const pageErrors: string[] = [];
  const serverErrors: string[] = [];

  page.on("pageerror", (err) => {
    const msg = err.message || String(err);
    if (IGNORED_PAGE_ERROR_PATTERNS.some((re) => re.test(msg))) return;
    pageErrors.push(msg);
  });

  page.on("response", (res: Response) => {
    const status = res.status();
    if (status >= 500) {
      serverErrors.push(`${status} ${res.request().method()} ${res.url()}`);
    }
  });

  return {
    pageErrors,
    serverErrors,
    reset() {
      pageErrors.length = 0;
      serverErrors.length = 0;
    },
    assertClean() {
      expect(
        serverErrors,
        `Unexpected 5xx responses:\n${serverErrors.join("\n")}`,
      ).toEqual([]);
      expect(
        pageErrors,
        `Unexpected uncaught page errors:\n${pageErrors.join("\n")}`,
      ).toEqual([]);
    },
  };
}

export async function assertHealthyRoute(
  page: Page,
  path: string,
  collector: ErrorCollector,
  options?: {
    allowRedirectTo?: RegExp;
    expectedText?: RegExp;
    waitMs?: number;
  },
): Promise<void> {
  collector.reset();

  const response = await page.goto(path, { waitUntil: "domcontentloaded" });
  expect(response, `No HTTP response for ${path}`).not.toBeNull();
  const status = response!.status();
  expect(status, `Route ${path} returned HTTP ${status}`).toBeLessThan(400);

  await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => {
    // Pages with open sockets, maps, or long-polling may not reach networkidle; continue.
  });
  if (options?.waitMs) {
    await page.waitForTimeout(options.waitMs);
  }

  const finalUrl = page.url();
  // A signed-in project that lands on /auth has lost its session: the login
  // page would otherwise pass every check below.
  if (isAuthenticatedProject()) {
    expect(
      new URL(finalUrl).pathname,
      `Session lost: ${path} redirected to ${finalUrl}`,
    ).not.toMatch(/^\/auth(\/|$)/);
  }
  if (options?.allowRedirectTo) {
    expect(finalUrl).toMatch(options.allowRedirectTo);
  }

  const bodyText = await page.locator("body").innerText();
  expect(bodyText.trim().length, `Empty page body at ${path}`).toBeGreaterThan(
    0,
  );
  expect(
    bodyText,
    `Next.js Application error rendered at ${path}`,
  ).not.toMatch(/Application error: a client-side exception/i);
  expect(
    bodyText,
    `404 Not Found rendered at ${path}`,
  ).not.toMatch(/This page could not be found/i);

  if (options?.expectedText) {
    expect(bodyText).toMatch(options.expectedText);
  }

  collector.assertClean();
}

export async function signInViaAuthPage(
  page: Page,
  email: string,
  password: string,
): Promise<void> {
  await page.goto("/auth", { waitUntil: "domcontentloaded" });
  await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => {});

  const emailInput = page.locator('input[type="email"]:visible').first();
  await expect(emailInput).toBeVisible();
  await emailInput.fill(email);

  const passwordInput = page
    .locator('input[type="password"]:visible')
    .first();
  await expect(passwordInput).toBeVisible();
  await passwordInput.fill(password);

  const submitBtn = page
    .locator('button[type="submit"]:visible')
    .filter({ hasText: /Log\s*In/i })
    .first();
  await expect(submitBtn).toBeVisible();
  await submitBtn.click();

  await page.waitForURL((url) => !url.pathname.startsWith("/auth"), {
    timeout: 25_000,
  });
  await page.waitForLoadState("networkidle", { timeout: 6_000 }).catch(() => {});
}
