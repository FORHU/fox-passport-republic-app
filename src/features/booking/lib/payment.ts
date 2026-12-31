import { apiErrorCode, getApiErrorMessage } from "@/shared/lib/apiError";

/** What a payment charges: the server decides it (api#559), never checkout. */
export type AmountDue = { amount: number; currency: string };

export type PaymentFailure = {
  /** The server's own sentence, e.g. "This booking is already paid." */
  message: string;
  code: string | null;
  /** False when asking again can't change the answer. */
  canRetry: boolean;
};

/**
 * Refusals that a second try gets again: the booking is paid or closed
 * (`NOT_PAYABLE`), something on it is priced in another currency
 * (`CURRENCY_MISMATCH`), it isn't this person's (`FORBIDDEN`), or it is a
 * public event the venue owner hasn't agreed to yet (`AWAITING_AGREEMENT`)
 * or whose time to pay is over (`PAY_DEADLINE_PASSED`, api#578). The booking
 * page says what happens next.
 */
const FINAL = new Set([
  "NOT_PAYABLE",
  "CURRENCY_MISMATCH",
  "FORBIDDEN",
  "AWAITING_AGREEMENT",
  "PAY_DEADLINE_PASSED",
]);

/** Not a "no" but a "not yet": a public event waiting on the venue owner. */
export const isAwaitingAgreement = (failure: PaymentFailure | null) =>
  failure?.code === "AWAITING_AGREEMENT";

export function paymentFailure(error: unknown): PaymentFailure {
  const code = apiErrorCode(error);
  return {
    message: getApiErrorMessage(
      error,
      "Could not initialize payment. Please try again.",
    ),
    code,
    canRetry: !code || !FINAL.has(code),
  };
}

/**
 * The confirm endpoint's answers to a payment that was taken and is given back
 * in full: the booking was already paid, or was cancelled first.
 */
const RETURNED = new Set(["PAID_TWICE", "PAID_AFTER_CANCELLATION"]);

export function isPaymentReturned(error: unknown): boolean {
  return RETURNED.has(apiErrorCode(error) ?? "");
}

/**
 * The confirm endpoint's answer to a payment that doesn't cover what was
 * left: it is kept, and the booking stays pending. That endpoint sends no
 * error code, so its sentence is the signal.
 */
const SHORT_PAYMENT = "This payment does not cover the booking";

export function isShortPayment(error: unknown): boolean {
  return getApiErrorMessage(error, "") === SHORT_PAYMENT;
}
