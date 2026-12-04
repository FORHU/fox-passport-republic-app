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
 * (`CURRENCY_MISMATCH`), or it isn't this person's (`FORBIDDEN`).
 */
const FINAL = new Set(["NOT_PAYABLE", "CURRENCY_MISMATCH", "FORBIDDEN"]);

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
 * The confirm endpoint's answer to a payment that doesn't cover what was
 * left: it is kept, and the booking stays pending. That endpoint sends no
 * error code, so its sentence is the signal.
 */
const SHORT_PAYMENT = "This payment does not cover the booking";

export function isShortPayment(error: unknown): boolean {
  return getApiErrorMessage(error, "") === SHORT_PAYMENT;
}
