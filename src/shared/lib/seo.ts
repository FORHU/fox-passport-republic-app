import type { Metadata } from "next";

/**
 * The site's own origin, with no trailing slash: every absolute URL search
 * engines and link previews see (metadataBase, canonical, Open Graph,
 * JSON-LD, robots.txt, sitemap.xml) is built from it. The launch domain is
 * not final, so it comes from `NEXT_PUBLIC_APP_URL` alone; never write the
 * domain anywhere else. Page metadata uses relative paths (`url: "/terms"`),
 * which `metadataBase` resolves against this.
 */
export const siteUrl = (
  process.env.NEXT_PUBLIC_APP_URL || "https://foxpassport.com"
).replace(/\/+$/, "");

/**
 * The site's default share card, drawn by `app/opengraph-image.tsx`. Pages
 * inherit it on their own, except pages whose metadata sets an `openGraph` or
 * `twitter` object: Next.js merges metadata shallowly, so that replaces the
 * layout's object, image included. Those pages (legal, category, Foxer and
 * citizen profiles) list this one explicitly.
 */
export const DEFAULT_SHARE_IMAGE = {
  url: "/opengraph-image",
  width: 1200,
  height: 630,
  alt: "FoxPassport: discover events and experiences near you",
};

/**
 * Creator-written text as a `<meta name="description">`: markdown stripped,
 * whitespace collapsed, and at most `max` characters (156, what Google shows),
 * cut at a whole word with "…" when it had to be shortened. Returns "" for
 * empty input so callers can fall back with `||`.
 */
export function toMetaDescription(
  text: string | null | undefined,
  max = 156,
): string {
  if (!text) return "";
  const plain = text
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, "$1") // images: keep the alt text
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // links: keep the label
    .replace(/^[ \t]{0,3}(?:#{1,6}|>|[-*+]|\d+[.)])[ \t]+/gm, "") // headings, quotes, lists
    .replace(/__(.+?)__/g, "$1")
    .replace(/\*+|~~|`+/g, "")
    .replace(/\s+/g, " ")
    .trim();

  // Count code points, so an emoji is never cut in half.
  const chars = Array.from(plain);
  if (chars.length <= max) return plain;

  const cut = chars.slice(0, max - 1).join(""); // room for the "…"
  const lastSpace = cut.lastIndexOf(" ");
  // Without a space in the last 40%, one very long word: cut it.
  const words = lastSpace > cut.length * 0.6 ? cut.slice(0, lastSpace) : cut;
  return `${words.replace(/[\s,;:.\-–—]+$/, "")}…`;
}

/**
 * Whether this build asks search engines to stay away. Set
 * `NEXT_PUBLIC_DISABLE_INDEXING=true` for dev/staging builds (deploy-dev.yml
 * does); unset, the site is indexable, so production can never be hidden by
 * a forgotten variable. `NEXT_PUBLIC_` because it is inlined at `next build`,
 * which is when static pages render their `<meta name="robots">`.
 */
export const indexingDisabled =
  process.env.NEXT_PUBLIC_DISABLE_INDEXING === "true";

/**
 * Search Console and Bing Webmaster Tools ownership tags, from
 * `NEXT_PUBLIC_GOOGLE_SITE_VERIFICATION` / `NEXT_PUBLIC_BING_SITE_VERIFICATION`
 * (the token only). Each tag renders only when its token is set, so dev and
 * preview builds carry none. Undefined when neither is set.
 */
export function verificationMetadata(
  google?: string,
  bing?: string,
): Metadata["verification"] {
  const googleToken = google?.trim();
  const bingToken = bing?.trim();
  if (!googleToken && !bingToken) return undefined;
  return {
    ...(googleToken ? { google: googleToken } : {}),
    ...(bingToken ? { other: { "msvalidate.01": bingToken } } : {}),
  };
}

/** The root layout's `robots` metadata for an indexable or a hidden build. */
export function robotsMetadata(disabled: boolean): Metadata["robots"] {
  if (disabled) {
    return {
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    };
  }
  return {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-video-preview": -1,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  };
}

// dev.foxpassport.com (staging), Vercel previews and localhost answer
// `noindex`, so search engines never list their seed data or treat them as
// duplicates of foxpassport.com. A deny-list, not an allow-list: behind a
// reverse proxy that rewrites Host, an allow-list would noindex production.
// robots.txt must stay crawlable there: a crawler has to fetch a page to see
// this header. This covers hosts whose build lacks the flag above.
export function isNonProductionHost(headers: Headers): boolean {
  const host = (headers.get("x-forwarded-host") ?? headers.get("host") ?? "")
    .split(",")[0]
    .trim()
    .split(":")[0]
    .toLowerCase();
  return (
    host === "dev.foxpassport.com" ||
    host.endsWith(".vercel.app") ||
    host === "localhost" ||
    host === "127.0.0.1"
  );
}
