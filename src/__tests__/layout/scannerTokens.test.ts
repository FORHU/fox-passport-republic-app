import { describe, it, expect } from "vitest";
import { readFileSync } from "node:fs";
import { join } from "node:path";

const read = (p: string) => readFileSync(join(process.cwd(), p), "utf8");
const D = "src/app/creator-dashboard/_components/scanner";
const SCANNER = [
  "src/app/scanner/page.tsx",
  "src/app/creator-dashboard/check-in/page.tsx",
  `${D}/LiveCameraScanner.tsx`,
  `${D}/PhotoSnapUploader.tsx`,
  `${D}/ScanResultFeedback.tsx`,
  `${D}/ScannerHeader.tsx`,
  `${D}/ScannerModeTabs.tsx`,
];

/**
 * WUIX-05 scanner pass (app#596): scan results use the theme's status
 * tokens (success / warning / error) so they stay readable in light mode,
 * with text at 12px or more and copy at 60% white or more.
 */
describe("Scanner uses the type, copy and status floors (WUIX-05)", () => {
  it.each(SCANNER)("%s keeps text at 12px or more", (file) => {
    expect(read(file)).not.toMatch(/text-\[(8|9|10|11)px\]/);
  });

  it.each(SCANNER)("%s has no copy below 60% white", (file) => {
    const copy = read(file).replace(/material-symbols-outlined[^"`]*/g, "");
    expect(copy).not.toMatch(/(?<![\w:/-])text-white\/(20|30|40|45|50)\b/);
  });

  it.each(SCANNER)("%s uses status tokens, not raw hues", (file) => {
    expect(read(file)).not.toMatch(/(text|bg|border)-(emerald|amber|rose|red|green|lime)-\d{3}/);
  });
});
