import { describe, expect, it } from "vitest";
import { initialsAvatar } from "../initialsAvatar";

const text = (name: string) =>
  decodeURIComponent(initialsAvatar(name)).match(/central">(.*)<\/text>/)?.[1];

describe("initialsAvatar", () => {
  it("uses the first and last word", () => {
    expect(text("Maria Clara Santos")).toBe("MS");
    expect(text("  Rosa ")).toBe("R");
    expect(text("Ñora Đặng")).toBe("ÑĐ");
  });

  it("stays a valid picture for empty names and markup", () => {
    expect(text("")).toBe("");
    expect(text("<b> &x")).toBe("");
  });

  it("asks no outside service", () => {
    expect(initialsAvatar("Rosa")).toMatch(/^data:image\/svg\+xml,/);
  });
});
