import { readdirSync, readFileSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// A pop-up built from plain divs leaves the keyboard focus on the page behind
// it and tells a screen reader nothing (app#668). Anything that dims the whole
// page needs `DialogPanel` or a Radix dialog.
const ROOT = join(process.cwd(), "src");
// The dimmed area behind the phone menu, not a pop-up.
const NOT_A_POPUP = ["features/admin/components/AdminSidebar.tsx"];

function tsxFiles(dir: string): string[] {
  return readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const path = join(dir, entry.name);
    if (entry.isDirectory())
      return entry.name === "__tests__" ? [] : tsxFiles(path);
    return entry.name.endsWith(".tsx") ? [path] : [];
  });
}

describe("pop-ups", () => {
  it("are dialogs for the keyboard and for screen readers", () => {
    const missing = tsxFiles(ROOT)
      .filter((path) => {
        const source = readFileSync(path, "utf8");
        return (
          /fixed inset-0[^"`]*bg-black\//.test(source) &&
          !/DialogPanel|useDialogFocus|@radix-ui\/react-dialog/.test(source)
        );
      })
      .map((path) => relative(ROOT, path).replaceAll("\\", "/"))
      .filter((path) => !NOT_A_POPUP.includes(path));
    expect(missing).toEqual([]);
  });
});
