import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");

const DISCOVERY = [
  "src/app/search/_components/SearchClient.tsx",
  "src/features/search/components/SearchFilters.tsx",
  "src/features/search/components/SearchResultsMap.tsx",
  "src/features/match/components/FoxerProfile.tsx",
  "src/features/landing/journey/PackageResults.tsx",
  "src/shared/components/ui/badge.tsx",
];

/**
 * WUIX-05 discovery pass (app#596): search, packages and the Provider
 * profile keep text at 12px or more, copy and placeholders at 60% white or
 * more, and status colours on the theme tokens (text-error, not red-400).
 */
describe("Discovery screens use the type and colour floors (WUIX-05)", () => {
  it.each(DISCOVERY)("%s keeps text at 12px or more", (file) => {
    const src = read(file);
    expect(src).not.toMatch(/text-\[(8|9|10|11)px\]/);
    expect(src).not.toMatch(/fontSize:\s*(8|9|10|11)\b/);
  });

  it.each(DISCOVERY)("%s has no copy or placeholder below 60% white", (file) => {
    const src = read(file)
      // Decorative, aria-hidden empty-state icons may stay faint.
      .replace(/material-symbols-outlined[^"]*/g, "");
    expect(src).not.toMatch(/(?<![\w-])text-white\/(20|30|40|45|50)\b/);
    expect(src).not.toMatch(/placeholder:text-white\/(20|30|40|45|50)\b/);
  });

  it.each(DISCOVERY)("%s uses status tokens, not raw red", (file) => {
    expect(read(file)).not.toMatch(/(text|border)-red-\d{3}/);
  });
});
