import { describe, expect, it } from "vitest";
import { itemBookingIsOver } from "../itemBookingOver";

const now = new Date("2030-03-06T12:00:00Z");

describe("itemBookingIsOver (api#894)", () => {
  it("is over once the end date has passed, or is reached", () => {
    expect(
      itemBookingIsOver("asset", { endDate: "2030-03-05T00:00:00Z" }, now),
    ).toBe(true);
    expect(
      itemBookingIsOver("asset", { endDate: "2030-03-06T12:00:00Z" }, now),
    ).toBe(true);
  });

  it("is not over before the end date", () => {
    expect(
      itemBookingIsOver("asset", { endDate: "2030-03-07T00:00:00Z" }, now),
    ).toBe(false);
  });

  it("a service with no end date is over once it has started", () => {
    expect(
      itemBookingIsOver(
        "service",
        { endDate: null, scheduledDate: "2030-03-06T08:00:00Z" },
        now,
      ),
    ).toBe(true);
    expect(
      itemBookingIsOver(
        "service",
        { endDate: null, scheduledDate: "2030-03-07T08:00:00Z" },
        now,
      ),
    ).toBe(false);
  });

  it("an asset with no end date is not treated as over", () => {
    expect(itemBookingIsOver("asset", { endDate: null }, now)).toBe(false);
  });
});
