import { describe, expect, it } from "vitest";
import { keptAmount, sentAsText } from "../payouts";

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

describe("sentAsText (D20)", () => {
  const converted = {
    status: "paid" as const,
    payoutAmount: 100,
    currency: "PHP",
    settledAmount: "1.55",
    settledCurrency: "USD",
  };

  it("says what a converted payout was sent as, and the rate", () => {
    expect(sentAsText(converted)).toBe("Sent as USD 1.55 (1 USD = 64.52 PHP)");
  });

  it("says nothing before it is sent, or when nothing was converted", () => {
    expect(sentAsText({ ...converted, status: "pending" })).toBeNull();
    expect(
      sentAsText({ ...converted, settledAmount: null, settledCurrency: null }),
    ).toBeNull();
    expect(sentAsText({ status: "paid", payoutAmount: 100 })).toBeNull();
  });
});
