import { describe, expect, it } from "vitest";
import {
  eventPriceError,
  packagePricingPayload,
} from "@/features/event/lib/packagePricing";

/** A per-event package is saved only with the price its owner set (api#858). */
describe("package pricing", () => {
  it("needs a price above zero, within the limit, for per event only", () => {
    const perEvent = (eventPrice: string) =>
      eventPriceError({ billing: "per_event", eventPrice });
    for (const bad of ["", " ", "0", "-5", "abc", "10000000", "1.234"])
      expect(perEvent(bad), bad).toBeTruthy();
    expect(perEvent("45000.50")).toBeNull();
    expect(eventPriceError({ billing: "per_day", eventPrice: "" })).toBeNull();
  });

  it("sends the choice and price together, and neither while incomplete", () => {
    expect(
      packagePricingPayload({ billing: "per_event", eventPrice: "45000" }),
    ).toEqual({ billing: "per_event", eventPrice: 45000 });
    expect(
      packagePricingPayload({ billing: "per_event", eventPrice: "" }),
    ).toEqual({});
    expect(
      packagePricingPayload({ billing: "per_day", eventPrice: "45000" }),
    ).toEqual({ billing: "per_day" });
  });
});
