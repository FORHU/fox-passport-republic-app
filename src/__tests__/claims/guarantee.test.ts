import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

// Removed by the owner (app#664): nothing in the platform carried it out.
const PROMISES = [
  /FoxPassport Guarantee/i,
  /got your back with a full refund/i,
  /vibe isn(&apos;|&rsquo;|'|’)t as described/i,
  /your booking is protected/i,
];

const SRC = join(process.cwd(), "src");

describe("FoxPassport Guarantee", () => {
  it("isn't promised anywhere", () => {
    const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter(
      (path) => /\.tsx?$/.test(path) && !/__tests__|\.test\./.test(path),
    );
    expect(files.length).toBeGreaterThan(100);
    const found = files.filter((path) => {
      const text = readFileSync(join(SRC, path), "utf8").replace(/\s+/g, " ");
      return PROMISES.some((promise) => promise.test(text));
    });
    expect(found).toEqual([]);
  });
});
