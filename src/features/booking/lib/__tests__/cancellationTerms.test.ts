import { describe, expect, it } from "vitest";
import { agreedPolicyOf, cancellationLines } from "../cancellationTerms";

const rule = (hoursBeforeEvent: number, refundPercent: number) => ({
  hoursBeforeEvent,
  refundPercent,
});

describe("cancellationLines", () => {
  it("is a full refund before the start when there is no policy, as in the API", () => {
    expect(cancellationLines({ name: null, rules: [] })).toEqual([
      "Full refund if you cancel before the start.",
    ]);
  });

  it("lists the rules from the earliest, then no refund", () => {
    expect(
      cancellationLines({ name: "Moderate", rules: [rule(1, 50), rule(48, 100)] }),
    ).toEqual([
      "Full refund if you cancel at least 48 hours before the start.",
      "50% refund if you cancel at least 1 hour before the start.",
      "No refund if you cancel later than that.",
    ]);
  });

  it("doesn't add a line when a rule runs up to the start", () => {
    expect(
      cancellationLines({ name: "Flexible", rules: [rule(24, 100), rule(0, 25)] }),
    ).toEqual([
      "Full refund if you cancel at least 24 hours before the start.",
      "25% refund if you cancel any later, before the start.",
    ]);
  });

  it("reads one rule from the start on its own", () => {
    expect(cancellationLines({ name: "Strict", rules: [rule(0, 0)] })).toEqual([
      "No refund if you cancel before the start.",
    ]);
  });
});

describe("agreedPolicyOf", () => {
  it("reads the policy kept with the booking", () => {
    const policy = { name: "Flexible", rules: [rule(24, 100)] };
    expect(agreedPolicyOf({ cancellationPolicySnapshot: policy })).toEqual(policy);
  });

  it.each([null, undefined, {}, { cancellationPolicySnapshot: null }])(
    "is null without one (%j)",
    (booking) => expect(agreedPolicyOf(booking)).toBeNull(),
  );
});
