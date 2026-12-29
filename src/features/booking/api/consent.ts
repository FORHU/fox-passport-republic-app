import { isAxiosError } from "axios";
import api from "@/shared/lib/axios";
import type { AgreedPolicy } from "@/features/booking/lib/cancellationTerms";

export type PolicyBookingKind = "event" | "asset" | "service";

/** The cancellation policy of a booking, as the API identifies its exact text. */
export interface PolicyToAccept {
  version: string;
  sha256: string;
  snapshot: AgreedPolicy;
}

/**
 * The policy a customer is about to agree to (api#982). Null when this API
 * can't record it: it's older than the consent records, or the booking's id
 * isn't one they take (sample data).
 */
export async function fetchPolicyToAccept(
  kind: PolicyBookingKind,
  bookingId: string,
): Promise<PolicyToAccept | null> {
  try {
    const { data } = await api.get(
      `/consent/cancellation-policy/${kind}/${encodeURIComponent(bookingId)}`,
    );
    return data.data;
  } catch (error) {
    const status = isAxiosError(error) ? error.response?.status : undefined;
    if (status === 404 || status === 400) return null;
    throw error;
  }
}

/** Saves who agreed to which policy. The API takes the person and the time. */
export async function acceptPolicy(
  kind: PolicyBookingKind,
  bookingId: string,
  { version, sha256 }: PolicyToAccept,
): Promise<void> {
  await api.post("/consent/acceptances", {
    context: "checkout",
    acceptances: [
      {
        type: "cancellation_policy",
        version,
        sha256,
        accepted: true,
        // The same policy ticked again is the same acceptance.
        idempotencyKey: `policy:${kind}:${bookingId}:${sha256.slice(0, 16)}`,
        booking: { kind, id: bookingId },
      },
    ],
  });
}

/** The policy changed after it was shown. */
export const isPolicyOutdated = (error: unknown) =>
  isAxiosError(error) && error.response?.data?.code === "CONSENT_OUTDATED";
