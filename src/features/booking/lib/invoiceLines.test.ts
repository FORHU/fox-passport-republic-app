import { describe, expect, it } from "vitest";
import { invoiceLines } from "./invoiceLines";

const line = (over: object = {}) => ({
  agreedPrice: "1000",
  commissionAmount: "100",
  platformFeeAmount: "50",
  processingFeeAmount: "30",
  status: "approved",
  ...over,
});

describe("invoiceLines", () => {
  const booking = {
    venueTransactions: [line({ venue: { name: "Hall" } })],
    assetTransactions: [
      line({ asset: { name: "Speaker" } }),
      line({ asset: { name: "Refused" }, status: "rejected" }),
    ],
  };

  it("gives the customer whole prices that add up to the total", () => {
    expect(invoiceLines(booking, 2360, true)).toEqual({
      allIncluded: true,
      lines: [
        { label: "Hall", amount: 1180 },
        { label: "Speaker", amount: 1180 },
      ],
    });
  });

  it("keeps the Suppliers' prices for the event's side", () => {
    const { allIncluded, lines } = invoiceLines(booking, 2360, false);
    expect(allIncluded).toBe(false);
    expect(lines.map((l) => l.amount)).toEqual([1000, 1000]);
  });

  it("claims nothing when the lines aren't the total, or have no fees stored", () => {
    expect(invoiceLines(booking, 2000, true).allIncluded).toBe(false);
    const old = {
      venueTransactions: [line({ platformFeeAmount: null })],
    };
    expect(invoiceLines(old, 1180, true).allIncluded).toBe(false);
  });
});
