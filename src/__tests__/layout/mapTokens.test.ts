import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const PAGE = "src/features/venue/components/VenuesMapPageClient.tsx";
const MAP = "src/shared/components/ui/VenuesMap.tsx";

/**
 * WUIX-05 map pass (app#596): the Venue Map page and its map markers and
 * popups keep text at 12px or more, copy at 60% white or more, and status
 * colours on the theme tokens.
 */
describe("Venue Map uses the type and colour floors (WUIX-05)", () => {
  it("page: 12px floor, 60% copy floor, status tokens", () => {
    const src = read(PAGE);
    expect(src).not.toMatch(/text-\[(8|9|10|11)px\]/);
    const copy = src.replace(/material-symbols-outlined[^"]*/g, "");
    expect(copy).not.toMatch(/(?<![\w:/-])text-white\/(20|30|40|45|50)\b/);
    expect(src).not.toMatch(/placeholder:text-white\/(20|30|40|45|50)\b/);
    expect(src).not.toMatch(/(text|bg|border)-(amber|lime|red)-\d{3}/);
  });

  it("map markers and popups: no inline text under 12px", () => {
    expect(read(MAP)).not.toMatch(/font-size:\s*(8|9|10|11)px/);
  });

  it("building popup uses dark ink on Mapbox's white popup card", () => {
    const src = read(MAP);
    const popup = src.slice(src.indexOf("const openBuildingPopup"), src.indexOf("popupContent.querySelectorAll"));
    expect(popup).not.toMatch(/color:#fff\b/i);
    expect(popup).toMatch(/color:#111317/);
  });
});
