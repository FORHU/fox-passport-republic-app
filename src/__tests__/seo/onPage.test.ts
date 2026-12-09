// @vitest-environment node
import { describe, it, expect } from "vitest";
import { verificationMetadata } from "@/shared/lib/seo";
import { DESTINATIONS } from "@/features/landing/journey/data";

/**
 * Search-engine ownership tags come from env and render only when set; the
 * landing's feature photos carry real alt text (the tiles render it).
 */

describe("verificationMetadata", () => {
  it("renders nothing when neither token is set", () => {
    expect(verificationMetadata(undefined, undefined)).toBeUndefined();
    expect(verificationMetadata("", "  ")).toBeUndefined();
  });

  it("emits only the tags whose token is set", () => {
    expect(verificationMetadata(" g-token ", undefined)).toEqual({
      google: "g-token",
    });
    expect(verificationMetadata(undefined, "b-token")).toEqual({
      other: { "msvalidate.01": "b-token" },
    });
    expect(verificationMetadata("g", "b")).toEqual({
      google: "g",
      other: { "msvalidate.01": "b" },
    });
  });
});

describe("landing feature photos", () => {
  it("every feature photo has alt text", () => {
    const photos = DESTINATIONS.flatMap((d) => d.features.map((f) => f.photo));
    expect(photos.length).toBeGreaterThan(0);
    for (const photo of photos) {
      expect(photo.alt.trim().length, photo.src).toBeGreaterThan(5);
    }
  });
});
