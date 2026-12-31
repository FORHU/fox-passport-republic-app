import { describe, expect, it } from "vitest";

import { chargedPeriods, rateUnit } from "../rateUnit";

describe("rateUnit", () => {
  it.each([
    ["hourly", "hr"],
    ["daily", "day"],
    ["nightly", "night"],
    ["weekly", "week"],
    ["monthly", "month"],
    ["yearly", "year"],
    ["one_time", "booking"],
    ["flat", "booking"],
  ])("shows %s as %s", (rate, unit) => {
    expect(rateUnit(rate)).toBe(unit);
  });

  it("falls back to day when the rate is missing or unknown", () => {
    expect(rateUnit(undefined)).toBe("day");
    expect(rateUnit(null)).toBe("day");
    expect(rateUnit("")).toBe("day");
    expect(rateUnit("hour")).toBe("day");
  });
});

describe("chargedPeriods", () => {
  it.each([
    [1, "hourly", "1 hour"],
    [27, "hourly", "27 hours"],
    [3, "daily", "3 days"],
    [2, "weekly", "2 weeks"],
    [1, "one_time", "1 booking"],
  ])("says %s × %s as %s", (periods, rate, text) => {
    expect(chargedPeriods(periods, rate)).toBe(text);
  });
});
