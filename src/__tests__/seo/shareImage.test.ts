// @vitest-environment node
import { afterEach, describe, it, expect, vi } from "vitest";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import {
  formatSharePrice,
  loadPhoto,
  renderShareImage,
} from "@/shared/lib/og/shareImage";

/**
 * Link previews need a 1200x630 PNG. The card is drawn in code, and a photo
 * the renderer can't decode (WebP, a failed fetch) must fall back to the
 * branded design rather than break the image.
 */

/** Width and height from a PNG's IHDR chunk. */
function pngSize(bytes: Uint8Array) {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  return { width: view.getUint32(16), height: view.getUint32(20) };
}

const PNG_SIGNATURE = [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a];

async function renderToBytes(card: Parameters<typeof renderShareImage>[0]) {
  const res = await renderShareImage(card);
  expect(res.headers.get("content-type")).toBe("image/png");
  return new Uint8Array(await res.arrayBuffer());
}

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("renderShareImage", () => {
  it("draws the branded card as a 1200x630 PNG", async () => {
    const bytes = await renderToBytes({
      title: "Discover events and experiences near you",
      subtitle: "The venue, the gear and the crew for any event, in one booking.",
    });
    expect([...bytes.slice(0, 8)]).toEqual(PNG_SIGNATURE);
    expect(pngSize(bytes)).toEqual({ width: 1200, height: 630 });
  }, 30_000);

  it("draws a photo card with a long title and a price", async () => {
    const jpeg = await readFile(
      join(process.cwd(), "public", "features", "gear.jpg"),
    );
    const bytes = await renderToBytes({
      kicker: "Event",
      title:
        "Sunset rooftop dinner with live acoustic band, private chef and an open bar for the whole barkada",
      subtitle: `Makati, Metro Manila · From ${formatSharePrice(25000)}`,
      photo: `data:image/jpeg;base64,${jpeg.toString("base64")}`,
    });
    expect(pngSize(bytes)).toEqual({ width: 1200, height: 630 });
  }, 30_000);
});

describe("loadPhoto", () => {
  const respond = (body: BodyInit | null, type: string, status = 200) =>
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(body, { status, headers: { "content-type": type } })),
    );

  it("returns a data URI for PNG and JPEG", async () => {
    respond(new Uint8Array([1, 2, 3]), "image/jpeg");
    expect(await loadPhoto("https://cdn.test/a.jpg")).toBe("data:image/jpeg;base64,AQID");
  });

  it("falls back (null) for WebP, errors, empty bodies and no URL", async () => {
    respond(new Uint8Array([1]), "image/webp");
    expect(await loadPhoto("https://cdn.test/a.webp")).toBeNull();

    respond("nope", "text/html", 404);
    expect(await loadPhoto("https://cdn.test/missing.jpg")).toBeNull();

    respond(new Uint8Array([]), "image/png");
    expect(await loadPhoto("https://cdn.test/empty.png")).toBeNull();

    vi.stubGlobal("fetch", vi.fn(async () => Promise.reject(new Error("timeout"))));
    expect(await loadPhoto("https://cdn.test/slow.jpg")).toBeNull();

    expect(await loadPhoto(undefined)).toBeNull();
  });
});

describe("formatSharePrice", () => {
  it("formats pesos without centavos and hides a missing price", () => {
    // "PHP", not "₱": the brand fonts have no peso glyph.
    expect(formatSharePrice(25000)).toBe("PHP 25,000");
    expect(formatSharePrice(1499.5)).toBe("PHP 1,500");
    expect(formatSharePrice(0)).toBe("");
    expect(formatSharePrice(undefined)).toBe("");
  });
});
