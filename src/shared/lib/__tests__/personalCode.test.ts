import { describe, it, expect } from "vitest";
import {
  personalCodeFromScan,
  personPhotoUrl,
} from "@/shared/lib/personalCode";

const CODE = "cd".repeat(16);

describe("personalCodeFromScan", () => {
  it("reads the code from a personal QR link", () => {
    expect(personalCodeFromScan(`https://fox.test/u/${CODE}`)).toBe(CODE);
    expect(personalCodeFromScan(` https://fox.test/u/${CODE}/ `)).toBe(CODE);
    expect(personalCodeFromScan(`http://localhost:6001/u/${CODE}?x=1`)).toBe(
      CODE,
    );
  });

  it("ignores anything that is not a personal QR link", () => {
    for (const other of [
      "TKT-123",
      "",
      CODE,
      `https://fox.test/event/${CODE}`,
      "https://fox.test/u/not-a-code",
      `https://fox.test/u/${CODE.toUpperCase()}`,
      `ftp://fox.test/u/${CODE}`,
      `javascript:alert(1)//u/${CODE}`,
    ]) {
      expect(personalCodeFromScan(other), other).toBeNull();
    }
  });
});

describe("personPhotoUrl", () => {
  it("keeps a link, builds one from a key, and gives nothing for none", () => {
    expect(personPhotoUrl("https://x.test/a.png")).toBe("https://x.test/a.png");
    expect(personPhotoUrl("/avatars/a.png")).toMatch(/\/avatars\/a\.png$/);
    expect(personPhotoUrl(null)).toBeNull();
    expect(personPhotoUrl("")).toBeNull();
  });
});
