import { describe, it, expect } from "vitest";
import {
  isAwaitingAgreement,
  isShortPayment,
  paymentFailure,
} from "../payment";

const refused = (status: number, data: object) => ({
  response: { status, data },
});

describe("paymentFailure", () => {
  it("shows the server's sentence as it comes", () => {
    const failure = paymentFailure(
      refused(409, {
        success: false,
        code: "AMOUNT_MISMATCH",
        message: "The amount to pay is 1500 PHP.",
      }),
    );
    expect(failure).toEqual({
      message: "The amount to pay is 1500 PHP.",
      code: "AMOUNT_MISMATCH",
      canRetry: true,
    });
  });

  it.each([
    "NOT_PAYABLE",
    "CURRENCY_MISMATCH",
    "FORBIDDEN",
    "AWAITING_AGREEMENT",
    "PAY_DEADLINE_PASSED",
  ])("offers no retry for %s, which a second try gets again", (code) => {
    const failure = paymentFailure(
      refused(code === "FORBIDDEN" ? 403 : 409, { code, message: "No." }),
    );
    expect(failure.canRetry).toBe(false);
    expect(failure.message).toBe("No.");
  });

  it("falls back to a general sentence when the server can't be reached", () => {
    const failure = paymentFailure(new Error("Network Error"));
    expect(failure.message).toBe(
      "Could not initialize payment. Please try again.",
    );
    expect(failure.canRetry).toBe(true);
  });
});

describe("isAwaitingAgreement", () => {
  it("is a public event waiting on the venue owner (api#578)", () => {
    expect(
      isAwaitingAgreement(
        paymentFailure(
          refused(409, { code: "AWAITING_AGREEMENT", message: "Not yet." }),
        ),
      ),
    ).toBe(true);
    expect(isAwaitingAgreement(null)).toBe(false);
  });
});

describe("isShortPayment", () => {
  it("recognises the confirm endpoint's short-payment answer", () => {
    expect(
      isShortPayment(
        refused(400, {
          success: false,
          message: "This payment does not cover the booking",
        }),
      ),
    ).toBe(true);
  });

  it("is false for any other refusal", () => {
    expect(
      isShortPayment(
        refused(400, { message: "This payment has not succeeded at Stripe" }),
      ),
    ).toBe(false);
    expect(isShortPayment(new Error("Network Error"))).toBe(false);
  });
});
