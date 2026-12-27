import { describe, it, expect } from "vitest";
import { shortBookingReference } from "../reference";

/** Web parity with mobile's shortReference. */

describe("shortBookingReference", () => {
  it("shows a booking id as # and its first eight characters in capitals", () => {
    expect(
      shortBookingReference("3f2a9c1b-7d4e-4a1b-9c2d-0e1f2a3b4c5d"),
    ).toBe("#3F2A9C1B");
  });

  it("ignores spaces around the id", () => {
    expect(
      shortBookingReference("  3f2a9c1b-7d4e-4a1b-9c2d-0e1f2a3b4c5d \n"),
    ).toBe("#3F2A9C1B");
  });

  it("keeps anything that isn't a booking id as it is", () => {
    expect(shortBookingReference("FP-TICKET42")).toBe("FP-TICKET42");
    expect(shortBookingReference("3f2a9c1b")).toBe("3f2a9c1b");
  });
});
