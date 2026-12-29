import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { expect, it } from "vitest";
import { STORAGE } from "../storedItems";

const root = process.cwd();

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory())
      return name === "__tests__" ? [] : sources(path);
    return /\.tsx?$/.test(name) && !/\.test\./.test(name) ? [path] : [];
  });
}

/** Add what the code stores to storedItems.ts, so the cookie page stays true. */
it("lists every file that stores something in the browser", () => {
  const writing = sources(join(root, "src"))
    .filter((path) =>
      // Html5QrcodeScanner stores its camera choice itself.
      /(local|session)Storage\.setItem\(|createJSONStorage\(|new Html5QrcodeScanner\(/.test(
        readFileSync(path, "utf8"),
      ),
    )
    .map((path) => relative(root, path).replaceAll("\\", "/"));

  const listed = new Set(STORAGE.flatMap((item) => item.writtenBy));
  expect([...listed].sort()).toEqual(writing.sort());
}, 30_000);
