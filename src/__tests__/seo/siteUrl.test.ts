// @vitest-environment node
import { afterEach, describe, it, expect, vi } from "vitest";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";

/**
 * The launch domain is not final, so every absolute URL must follow
 * `NEXT_PUBLIC_APP_URL`, and creator-written text in JSON-LD must never be
 * able to close its <script> tag. Env is read when modules load, so each case
 * imports fresh copies with the env it wants.
 */

vi.mock("@/shared/lib/server/data", () => ({
  getVenues: async () => [{ id: "v1", status: "approved" }],
  getCategories: async () => [{ name: "birthday" }],
  getPublicEventTemplates: async () => [{ id: "e1" }],
  getPublicFoxers: async () => [{ id: "f1" }],
}));

async function load(appUrl?: string) {
  vi.resetModules();
  if (appUrl !== undefined) vi.stubEnv("NEXT_PUBLIC_APP_URL", appUrl);
  vi.stubEnv("NEXT_PUBLIC_ASSETS_URL", "");
  const { siteUrl } = await import("@/shared/lib/seo");
  const { default: robots } = await import("@/app/robots");
  const { default: sitemap } = await import("@/app/sitemap");
  const { default: EventJsonLd } = await import(
    "@/shared/components/seo/EventJsonLd"
  );
  const { default: PlaceJsonLd } = await import(
    "@/shared/components/seo/PlaceJsonLd"
  );
  const { default: FoxerJsonLd } = await import(
    "@/shared/components/seo/FoxerJsonLd"
  );
  const { default: WebsiteJsonLd } = await import(
    "@/shared/components/seo/WebsiteJsonLd"
  );
  const { serializeJsonLd } = await import("@/shared/components/seo/JsonLd");
  return {
    siteUrl,
    robots,
    sitemap,
    EventJsonLd,
    PlaceJsonLd,
    FoxerJsonLd,
    WebsiteJsonLd,
    serializeJsonLd,
  };
}

/** The JSON inside each <script type="application/ld+json"> of some markup. */
const ldBlocks = (html: string) =>
  [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(
    (m) => m[1],
  );

const XSS = "</script><script>alert(1)</script>";

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("siteUrl", () => {
  it("keeps today's default when NEXT_PUBLIC_APP_URL is unset", async () => {
    const { siteUrl } = await load("");
    expect(siteUrl).toBe("https://foxpassport.com");
  });

  it("follows NEXT_PUBLIC_APP_URL and drops trailing slashes", async () => {
    const { siteUrl } = await load("https://example.test//");
    expect(siteUrl).toBe("https://example.test");
  });

  it("drives robots.txt, the sitemap and every JSON-LD block", async () => {
    const m = await load("https://example.test");

    expect(m.robots().sitemap).toBe("https://example.test/sitemap.xml");

    const urls = (await m.sitemap()).map((entry) => entry.url);
    expect(urls.length).toBeGreaterThan(5);
    for (const url of urls) expect(url.startsWith("https://example.test/")).toBe(true);

    const html = renderToStaticMarkup(
      createElement("div", null, [
        createElement(m.EventJsonLd, {
          key: "e",
          event: {
            id: "e1",
            name: "Party",
            estimatedTotal: 25000,
            creator: { id: "c1", name: "Ana" },
          },
        }),
        createElement(m.PlaceJsonLd, { key: "p", venue: { id: "v1", title: "Hall" } }),
        createElement(m.FoxerJsonLd, { key: "f", foxer: { id: "f1", name: "Ana" } }),
        createElement(m.WebsiteJsonLd, { key: "w" }),
      ]),
    );
    const blocks = ldBlocks(html);
    expect(blocks).toHaveLength(4);
    expect(html).not.toContain("foxpassport.com");
    expect(html).toContain("https://example.test/event/e1");
    expect(html).toContain("https://example.test/venues/v1");
    expect(html).toContain("https://example.test/foxer/f1");
  });
});

describe("JSON-LD escaping", () => {
  it("escapes every < and still parses back to the same data", async () => {
    const { serializeJsonLd } = await load();
    const data = { name: XSS, description: "a < b <!-- c" };
    const json = serializeJsonLd(data);
    expect(json).not.toContain("<");
    expect(JSON.parse(json)).toEqual(data);
  });

  it("keeps creator text from closing the script tag on a rendered page", async () => {
    const m = await load("https://example.test");
    const html = renderToStaticMarkup(
      createElement("div", null, [
        createElement(m.EventJsonLd, {
          key: "e",
          event: { id: "e1", name: XSS, description: XSS, estimatedTotal: 1 },
        }),
        createElement(m.PlaceJsonLd, {
          key: "p",
          venue: { id: "v1", title: XSS, description: XSS },
        }),
        createElement(m.FoxerJsonLd, { key: "f", foxer: { id: "f1", name: XSS } }),
      ]),
    );
    // Exactly one opening and one closing tag per block: nothing injected.
    expect(html.match(/<script/g)).toHaveLength(3);
    expect(html.match(/<\/script>/g)).toHaveLength(3);
    for (const block of ldBlocks(html)) {
      expect(JSON.stringify(JSON.parse(block))).toContain(XSS);
    }
  });
});
