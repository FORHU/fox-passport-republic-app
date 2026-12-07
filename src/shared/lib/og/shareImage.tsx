import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { siteUrl, toMetaDescription } from "@/shared/lib/seo";

/**
 * The 1200x630 share card that link previews (Facebook, Messenger, X,
 * LinkedIn, Slack) show for a page: drawn in code from the brand, so there is
 * no design asset to keep in sync. Used by the `opengraph-image` and
 * `twitter-image` files of the root, event and venue routes.
 */

export const SHARE_IMAGE_SIZE = { width: 1200, height: 630 };

const INK = "#111317"; // viewport themeColor
const LIME = "#C4E85A"; // --accent
const MUTED = "#C9CDD4";

// Fonts and the logo live in public/, which the Docker image copies next to
// server.js, so they resolve from process.cwd() in dev, build and production.
const publicFile = (...parts: string[]) =>
  readFile(join(process.cwd(), "public", ...parts));

type ShareFont = {
  name: string;
  data: Buffer;
  weight: 500 | 700;
  style: "normal";
};

let assets: Promise<{ fonts: ShareFont[]; logo: string }> | undefined;

/** Brand fonts (latin + latin-ext) and the fox in lime, read once. */
function loadAssets() {
  assets ??= (async () => {
    const font = async (
      name: string,
      file: string,
      weight: ShareFont["weight"],
    ): Promise<ShareFont> => ({
      name,
      data: await publicFile("fonts", "og", file),
      weight,
      style: "normal",
    });
    const [fonts, logoSvg] = await Promise.all([
      Promise.all([
        font("Space Grotesk", "space-grotesk-latin-700-normal.woff", 700),
        font("Space Grotesk", "space-grotesk-latin-ext-700-normal.woff", 700),
        font("Plus Jakarta Sans", "plus-jakarta-sans-latin-500-normal.woff", 500),
        font("Plus Jakarta Sans", "plus-jakarta-sans-latin-ext-500-normal.woff", 500),
      ]),
      publicFile("foxonlylogo.svg"),
    ]);
    const lime = logoSvg.toString("utf8").replace('fill="#fff"', `fill="${LIME}"`);
    return {
      fonts,
      logo: `data:image/svg+xml;base64,${Buffer.from(lime).toString("base64")}`,
    };
  })().catch((error) => {
    assets = undefined; // try again on the next request
    throw error;
  });
  return assets;
}

const PHOTO_TYPES = new Set(["image/png", "image/jpeg"]);
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;

/**
 * A creator's photo as a data URI, or null when it can't be drawn: the
 * renderer only decodes PNG and JPEG, and a failed or slow fetch must never
 * break the card, so those fall back to the branded design.
 */
export async function loadPhoto(url?: string | null): Promise<string | null> {
  if (!url) return null;
  try {
    const res = await fetch(new URL(url, siteUrl), {
      signal: AbortSignal.timeout(4000),
      next: { revalidate: 3600 },
    });
    if (!res.ok) return null;
    const type = (res.headers.get("content-type") ?? "")
      .split(";")[0]
      .trim()
      .toLowerCase();
    if (!PHOTO_TYPES.has(type)) return null;
    const bytes = await res.arrayBuffer();
    if (bytes.byteLength === 0 || bytes.byteLength > MAX_PHOTO_BYTES) {
      return null;
    }
    return `data:${type};base64,${Buffer.from(bytes).toString("base64")}`;
  } catch {
    return null;
  }
}

export interface ShareCard {
  title: string;
  /** Small lime label above the title ("Event", "Venue"). */
  kicker?: string;
  subtitle?: string;
  /** From `loadPhoto`; null draws the branded background. */
  photo?: string | null;
}

/** Renders the share card as a PNG `ImageResponse`. */
export async function renderShareImage({
  title,
  kicker,
  subtitle,
  photo,
}: ShareCard): Promise<ImageResponse> {
  const { fonts, logo } = await loadAssets();
  const heading = toMetaDescription(title, photo ? 70 : 60) || "FoxPassport";
  const line = subtitle ? toMetaDescription(subtitle, 90) : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "56px 72px 64px",
          position: "relative",
          backgroundColor: INK,
          // Satori trims every style value: leave keys out, never `undefined`.
          ...(photo
            ? {}
            : {
                backgroundImage:
                  "radial-gradient(circle at 88% 12%, rgba(196,232,90,0.30), rgba(17,19,23,0) 55%)",
              }),
          fontFamily: "Plus Jakarta Sans",
          color: "#FFFFFF",
        }}
      >
        {photo ? (
          <img
            src={photo}
            alt=""
            width={SHARE_IMAGE_SIZE.width}
            height={SHARE_IMAGE_SIZE.height}
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              objectFit: "cover",
            }}
          />
        ) : null}
        {photo ? (
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: "100%",
              height: "100%",
              backgroundImage:
                "linear-gradient(to top, rgba(17,19,23,0.96) 0%, rgba(17,19,23,0.72) 40%, rgba(17,19,23,0.15) 100%)",
            }}
          />
        ) : null}

        <div
          style={{
            display: "flex",
            alignItems: "center",
            alignSelf: "flex-start",
            gap: 16,
            padding: photo ? "10px 22px 10px 14px" : 0,
            borderRadius: 999,
            backgroundColor: photo ? "rgba(17,19,23,0.72)" : "transparent",
          }}
        >
          <img src={logo} alt="" width={photo ? 48 : 72} height={photo ? 48 : 72} />
          <div
            style={{
              fontFamily: "Space Grotesk",
              fontSize: photo ? 30 : 44,
              fontWeight: 700,
              letterSpacing: -0.5,
            }}
          >
            FoxPassport
          </div>
        </div>

        <div style={{ display: "flex", flexDirection: "column", maxWidth: 1000 }}>
          {kicker ? (
            <div
              style={{
                fontSize: 26,
                fontWeight: 500,
                color: LIME,
                textTransform: "uppercase",
                letterSpacing: 3,
                marginBottom: 14,
              }}
            >
              {kicker}
            </div>
          ) : null}
          <div
            style={{
              fontFamily: "Space Grotesk",
              fontSize: photo ? 66 : 80,
              fontWeight: 700,
              lineHeight: 1.08,
              letterSpacing: -1.5,
            }}
          >
            {heading}
          </div>
          {line ? (
            <div
              style={{
                marginTop: 22,
                fontSize: 32,
                fontWeight: 500,
                lineHeight: 1.3,
                color: MUTED,
              }}
            >
              {line}
            </div>
          ) : null}
          {photo ? null : (
            <div
              style={{
                marginTop: 34,
                width: 120,
                height: 8,
                borderRadius: 999,
                backgroundColor: LIME,
              }}
            />
          )}
        </div>
      </div>
    ),
    { ...SHARE_IMAGE_SIZE, fonts },
  );
}

/**
 * "PHP 25,000" for a share card, or "" when there is no price to show. Not
 * "₱": neither brand font has the glyph, and the renderer would then fetch a
 * fallback font over the network at render time.
 */
export function formatSharePrice(amount: unknown): string {
  const value = Number(amount);
  if (!Number.isFinite(value) || value <= 0) return "";
  const digits = new Intl.NumberFormat("en-PH", {
    maximumFractionDigits: 0,
  }).format(value);
  return `PHP ${digits}`;
}
