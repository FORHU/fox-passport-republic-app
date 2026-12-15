import { describe, it, expect } from "vitest";
import {
  REJECTION_REASON_MAX,
  REJECTION_REASON_MIN,
  rejectionReasonError,
} from "../rejectionReason";

/** D6: the same rule as the API's `src/utils/rejection-reason.ts`. */
describe("rejectionReasonError", () => {
  it("is 10 to 1,000 characters", () => {
    expect(REJECTION_REASON_MIN).toBe(10);
    expect(REJECTION_REASON_MAX).toBe(1000);
  });

  it("refuses an empty, blank or short reason, counting after trimming", () => {
    expect(rejectionReasonError("")).toBe("10 more characters required");
    expect(rejectionReasonError("   \n\t ")).toBe(
      "10 more characters required",
    );
    expect(rejectionReasonError("  123456789  ")).toBe(
      "1 more character required",
    );
  });

  it("refuses a reason over 1,000 characters", () => {
    expect(rejectionReasonError("x".repeat(1001))).toMatch(/1000 characters/);
  });

  it("accepts exactly 10 and exactly 1,000 characters", () => {
    expect(rejectionReasonError("  1234567890  ")).toBeNull();
    expect(rejectionReasonError("y".repeat(1000))).toBeNull();
  });
});
