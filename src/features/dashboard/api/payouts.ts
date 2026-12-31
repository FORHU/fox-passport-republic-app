import api from "@/shared/lib/axios";

export type PayoutSourceType =
  | "event_asset_transaction"
  | "event_service_transaction"
  | "event_venue_transaction"
  | "event_host_markup"
  | "sponsorship"
  | "investor_revenue_share";

export type PayoutStatus = "pending" | "paid" | "failed";

/** Why the API isn't sending a payout yet (api#984). */
export type PayoutDelay =
  | "booking_not_over"
  | "protection_period"
  | "booking_not_completed"
  | "booking_disputed"
  | "payment_disputed"
  | "refund_pending"
  | "agreement_disputed";

/** When someone is paid. Worked out by the API only, never here. */
export interface PayoutTiming {
  eligibleAt?: string | null;
  delayReason?: PayoutDelay | null;
  onHold?: boolean;
}

/** A gear or service booking still to be completed, and so to be paid. */
export interface UpcomingPayout extends PayoutTiming {
  kind: "asset" | "service";
  bookingId: string;
}

export interface Payout extends PayoutTiming {
  id: string;
  providerId: string;
  sourceType: PayoutSourceType;
  sourceId: string;
  allocationAmount: number;
  platformFeeAmount: number;
  gatewayFeeAmount: number;
  /** Lowered by refunds until it is sent. */
  payoutAmount: number;
  /** Taken back from it by refunds after it was sent. */
  reversedAmount?: number | string | null;
  currency?: string;
  /** What was really sent, when Stripe settled the payment in another currency. */
  settledAmount?: number | string | null;
  settledCurrency?: string | null;
  status: PayoutStatus;
  providerReference: string | null;
  paidAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface MyPayoutsResponse {
  payouts: Payout[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
  totals: {
    paid: number;
    pending: number;
  };
}

/** What the person keeps of a payout (api#928), as the totals count it. */
export const keptAmount = (
  p: Pick<Payout, "payoutAmount" | "reversedAmount">,
): number => Number(p.payoutAmount) - Number(p.reversedAmount ?? 0);

/** What a converted payout was sent as, and the rate; null for the others. */
export function sentAsText(
  p: Pick<
    Payout,
    "status" | "payoutAmount" | "currency" | "settledAmount" | "settledCurrency"
  >,
): string | null {
  const sent = Number(p.settledAmount ?? 0);
  if (p.status !== "paid" || !p.settledCurrency || !(sent > 0)) return null;
  const rate = (Number(p.payoutAmount) / sent).toFixed(2);
  return `Sent as ${p.settledCurrency} ${sent.toFixed(2)} (1 ${p.settledCurrency} = ${rate} ${p.currency ?? "PHP"})`;
}

export async function fetchMyPayouts(
  page = 1,
  limit = 20,
): Promise<MyPayoutsResponse> {
  const resp = await api.get("/payouts/me", { params: { page, limit } });
  return {
    payouts: resp.data?.data ?? [],
    pagination: resp.data?.pagination,
    totals: resp.data?.totals ?? { paid: 0, pending: 0 },
  };
}

/** None from an API that doesn't have them yet: the page shows no dates. */
export async function fetchUpcomingPayouts(): Promise<UpcomingPayout[]> {
  try {
    const resp = await api.get("/payouts/me/upcoming");
    return resp.data?.data ?? [];
  } catch (e) {
    if ((e as { response?: { status?: number } }).response?.status === 404) {
      return [];
    }
    throw e;
  }
}

const day = (iso: string) =>
  new Date(iso).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });

/** What a Foxer is told about a payout that waits; null when nothing is known. */
export function payoutWaitText(p: PayoutTiming): string | null {
  if (p.onHold) return "On hold. Contact support for details.";
  const from = p.eligibleAt ? day(p.eligibleAt) : null;
  switch (p.delayReason) {
    case "booking_disputed":
      return "Waiting: the client reported a problem, and our team is reviewing it.";
    case "payment_disputed":
      return "Waiting: the client's bank is disputing the payment.";
    case "refund_pending":
      return "Waiting for a refund on this booking to be settled.";
    case "agreement_disputed":
      return "Waiting: a dispute about your agreement with FoxPassport is being reviewed.";
    case "booking_not_over":
      return from && `Payable from ${from}, 72 hours after the booking ends.`;
    case "protection_period":
      return (
        from && `Payable from ${from}, if the client doesn't report a problem.`
      );
    case "booking_not_completed":
      return "Waiting for the booking to be completed.";
    default:
      return null;
  }
}

export const PAYOUT_SOURCE_LABEL: Record<PayoutSourceType, string> = {
  event_asset_transaction: "Gear Rental",
  event_service_transaction: "Service Booking",
  event_venue_transaction: "Venue Booking",
  event_host_markup: "Host Markup",
  sponsorship: "Sponsorship",
  investor_revenue_share: "Investor Revenue Share",
};
