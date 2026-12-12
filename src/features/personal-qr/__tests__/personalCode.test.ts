import { describe, it, expect } from "vitest";
import {
  isPersonalCode,
  personalPhotoUrl,
} from "@/features/personal-qr/lib/personalCode";

/** app#510 */

describe("isPersonalCode", () => {
  it("accepts 32 lowercase hex characters", () => {
    expect(isPersonalCode("a".repeat(32))).toBe(true);
    expect(isPersonalCode("0123456789abcdef0123456789abcdef")).toBe(true);
  });

  it("refuses anything else", () => {
    for (const other of [
      "",
      "abc",
      "A".repeat(32),
      "g".repeat(32),
      "a".repeat(31),
      "a".repeat(33),
      `${"a".repeat(32)}/`,
      "../etc/passwd",
    ]) {
      expect(isPersonalCode(other), other).toBe(false);
    }
  });
});

describe("personalPhotoUrl", () => {
  it("keeps a full link and builds one from a bucket key", () => {
    expect(personalPhotoUrl("https://cdn.test/p.png")).toBe(
      "https://cdn.test/p.png",
    );
    expect(personalPhotoUrl("/avatars/p.png")).toMatch(
      /^https:\/\/.+\/avatars\/p\.png$/,
    );
  });

  it("gives nothing when there is no photo", () => {
    expect(personalPhotoUrl(null)).toBeNull();
    expect(personalPhotoUrl("")).toBeNull();
  });
});
