import { describe, expect, it } from "vitest";
import { inkOnFill } from "@/shared/constants/roles";

describe("inkOnFill", () => {
  it("puts black on pale fills and white on deep ones", () => {
    expect(inkOnFill("#C4E85A")).toBe("#000");
    expect(inkOnFill("#ADD13F")).toBe("#000");
    expect(inkOnFill("#5C62D6")).toBe("#fff");
  });

  it("follows the theme on a theme colour", () => {
    expect(inkOnFill("var(--periwinkle)")).toBe("var(--color-black)");
  });
});
