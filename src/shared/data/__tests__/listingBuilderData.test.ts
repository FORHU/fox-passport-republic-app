import { describe, expect, it } from "vitest";
import { BILLING_RATE_MAP, SERVICE_UNITS } from "../listingBuilderData";

// The API's BillingRate enum. It refuses any other value when saving.
const API_RATES = ["hourly", "daily", "weekly", "monthly", "yearly", "one_time"];

describe("Studio billing units (app#620)", () => {
  it("offers only units the API can save", () => {
    for (const unit of SERVICE_UNITS) {
      expect(API_RATES, unit).toContain(BILLING_RATE_MAP[unit]);
    }
  });

  it("no longer offers Other", () => {
    expect(SERVICE_UNITS).not.toContain("Other");
  });

  it("has a unit for every API rate, so a loaded service keeps its rate", () => {
    expect(new Set(Object.values(BILLING_RATE_MAP))).toEqual(
      new Set(API_RATES),
    );
  });
});
