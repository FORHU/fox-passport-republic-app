import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const SHELL = [
  "src/shared/components/layout/LandingHeader.tsx",
  "src/shared/components/layout/MobileBottomNav.tsx",
  "src/features/dashboard/components/DashboardHeader.tsx",
  "src/features/dashboard/components/CreatorNavMoreSheet.tsx",
  "src/features/dashboard/components/MobileCreatorBottomNav.tsx",
];

/**
 * WUIX-05 shell pass: the nav bars and headers follow the theme tokens, so
 * they switch with light mode, keep text at 12px or more, and never use the
 * faint 20–45% white that fails contrast for labels.
 */
describe("Web shell uses theme tokens (WUIX-05)", () => {
  it.each(SHELL)("%s has no hard-coded lime or white-alpha colours", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/#C4E85A/i);
    expect(src).not.toMatch(/rgba\(\s*255\s*,\s*255\s*,\s*255/);
    expect(src).not.toMatch(/rgba\(\s*(8|14|20)\s*,\s*(8|14|22)\s*,/);
  });

  it.each(SHELL)("%s keeps text at 12px or more", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/text-\[(8|9|10|11)px\]/);
    expect(src).not.toMatch(/fontSize:\s*(8|9|10|11)\b/);
  });

  it.each(SHELL)("%s has no text below 60% white", (file) => {
    expect(read(file)).not.toMatch(/text-white\/(20|30|40|45|50)\b/);
  });

  it("defines the nav tokens for dark and light, and one focus ring", () => {
    const css = read("src/app/globals.css");
    for (const token of ["--nav-glass", "--nav-shadow", "--nav-ink-muted"]) {
      expect(css.match(new RegExp(`${token}:`, "g"))?.length).toBe(2);
    }
    expect(css).toMatch(/@utility focus-ring\s*\{[\s\S]*?:focus-visible[\s\S]*?outline: 2px solid var\(--accent-text\)/);
  });
});
