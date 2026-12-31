import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

/**
 * Things the site told people that the platform doesn't do (app#652).
 * Payouts start when a booking is completed, never when the customer confirms
 * arrival; payments sit in the platform's Stripe account, not in escrow; and
 * no deadline for a refund, review or payout exists in the API.
 */
const UNTRUE = [
  /held safely/i,
  /\bour vault\b/i,
  /pending escrow/i,
  /to release (the held )?payment/i,
  /release payment/i,
  /funds are (secured|being released|releasing)/i,
  /cannot access (it|them) yet/i,
  /\d\s?[–-]\s?\d+ business days/i,
  /funds released/i,
  /(bookings|data)[^.]{0,80} will be erased/i,
  /24\/7 dedicated/i,
  /FoxPassport verified professional/i,
  // Some packages are priced on request (app#684).
  /every package (shows|and) its (estimated total|price)/i,
  /with the price already shown/i,
  // No claim to be available everywhere (owner, 2026-12-29).
  /launching worldwide/i,
  /anywhere in the world/i,
  /(event|night)(<\/span>)?, anywhere/i,
  /"anywhere\."/,
  /ultimate platform/i,
];

const SRC = join(process.cwd(), "src");

const files = readdirSync(SRC, { recursive: true, encoding: "utf8" }).filter(
  (path) => /\.tsx?$/.test(path) && !/__tests__|\.test\./.test(path),
);

describe("customer-facing claims", () => {
  it("doesn't bring back a claim the platform can't keep", () => {
    expect(files.length).toBeGreaterThan(100);
    const found = files.flatMap((path) => {
      // Prose is wrapped across lines in JSX.
      const text = readFileSync(join(SRC, path), "utf8").replace(/\s+/g, " ");
      return UNTRUE.filter((claim) => claim.test(text)).map(
        (claim) => `${path}: ${claim}`,
      );
    });
    expect(found).toEqual([]);
    // It reads every source file, which is slow on a busy computer.
  }, 30_000);
});
