import { describe, expect, it } from "vitest";
import { isVenueBookedDirectly } from "../directVenue";

describe("isVenueBookedDirectly", () => {
  const direct = {
    event: { templateId: null },
    venueTransactions: [{ commissionPct: null }],
    assetTransactions: [],
    serviceTransactions: [],
  };
  it("is one venue with nothing else", () => {
    expect(isVenueBookedDirectly(direct)).toBe(true);
    expect(isVenueBookedDirectly({ ...direct, assetTransactions: [{}] })).toBe(
      false,
    );
    expect(isVenueBookedDirectly({ ...direct, venueTransactions: [] })).toBe(
      false,
    );
  });
  it("is not a package or a quotation that only has a venue", () => {
    expect(
      isVenueBookedDirectly({ ...direct, event: { templateId: "t1" } }),
    ).toBe(false);
    expect(
      isVenueBookedDirectly({
        ...direct,
        venueTransactions: [{ commissionPct: "0" }],
      }),
    ).toBe(false);
  });
});
