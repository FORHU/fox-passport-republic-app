/**
 * The one rule for an admin's rejection reason (D6, owner 2026-12-15): the
 * applicant reads it, so it says why and what to fix. Trimmed, 10 to 1,000
 * characters. Mirrors the API's `src/utils/rejection-reason.ts`, which
 * enforces it on every reject route; change both together.
 */
export const REJECTION_REASON_MIN = 10;
export const REJECTION_REASON_MAX = 1000;

/** What is wrong with a reason as typed, or `null` when it can be sent. */
export function rejectionReasonError(reason: string): string | null {
  const length = reason.trim().length;
  if (length < REJECTION_REASON_MIN) {
    const missing = REJECTION_REASON_MIN - length;
    return `${missing} more character${missing === 1 ? "" : "s"} required`;
  }
  if (length > REJECTION_REASON_MAX) {
    return `Keep it to ${REJECTION_REASON_MAX} characters or fewer`;
  }
  return null;
}
