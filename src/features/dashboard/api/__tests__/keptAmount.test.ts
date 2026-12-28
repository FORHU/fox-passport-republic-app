import { describe, expect, it } from "vitest";
import { keptAmount } from "../payouts";

describe("keptAmount (api#928)", () => {
  it("takes what a refund took back off a sent payout", () => {
    // Decimal columns can come back as strings.
    expect(
      keptAmount({ payoutAmount: "1000" as never, reversedAmount: "300.5" }),
    ).toBe(699.5);
  });

  it("is the whole payout when nothing was taken back", () => {
    expect(keptAmount({ payoutAmount: 1000 })).toBe(1000);
  });
});
