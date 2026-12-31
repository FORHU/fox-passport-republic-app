// "booking" targets a direct-venue Booking (single provider, no template) —
// a template-based, multi-provider Event Booking has no per-booking price
// formula and stays out of scope. See the API repo's booking-edit-request
// service for the full reasoning.
export type BookingKind = "asset" | "service" | "booking";

export interface ItemBookingPayment {
  id: string;
  amount: number | string;
  method: string;
  provider: string;
  providerReference: string | null;
  status: string;
  paidAt: string | null;
  createdAt: string;
}

export interface ItemBookingRefund {
  id: string;
  amount: number | string;
  currency?: string;
  reason: string | null;
  providerReference: string | null;
  status: string;
  createdAt: string;
}

export type BookingEditRequestStatus =
  | "pending"
  | "approved"
  | "declined"
  | "withdrawn"
  | "expired";

/**
 * A citizen's proposed change (guest count/quantity, dates) to an existing
 * paid Asset/Service booking, subject to the owner's approval. The `canX`
 * flags are always computed and sent by the server per-viewer — never
 * derived on the frontend — see docs/adr/0003-booking-edit-requests.md in
 * the API repo.
 */
/**
 * What a change to a booking costs (api#851). Only what is added is charged, at
 * today's price, and only what is taken off is refunded.
 */
export interface BookingChangeQuote {
  currency: string;
  currentTotal: number;
  added: {
    itemsAmount: number;
    platformFeeAmount: number;
    totalAmount: number;
  };
  removed: {
    itemsAmount: number;
    discountAmount: number;
    platformFeeAmount: number;
    refundPercent: number;
    totalAmount: number;
  };
  /** Paid when positive, refunded when negative. */
  priceDelta: number;
  newTotal: number;
  paymentRequired: boolean;
  lines: { kind: "addition" | "reduction"; item: "base" | "extra_guest" }[];
}

export interface BookingEditRequest {
  id: string;
  assetBookingId: string | null;
  serviceBookingId: string | null;
  bookingId: string | null;
  requestedById: string;
  status: BookingEditRequestStatus;

  proposedQuantity: number | null;
  proposedGuestCount: number | null;
  proposedStartDate: string | null;
  proposedEndDate: string | null;

  currentTotalAmount: number;
  proposedTotalAmount: number;
  priceDelta: number;
  /** What it was asked for at; null for a request made before quotes. */
  priceQuote?: BookingChangeQuote | null;

  reason: string | null;
  declineReason: string | null;
  expiresAt: string;
  appliedAt: string | null;
  deltaPaymentIntentId: string | null;
  deltaClientSecret?: string | null;
  deltaRefundId: string | null;

  createdAt: string;
  updatedAt: string;

  canApprove: boolean;
  canDecline: boolean;
  canWithdraw: boolean;
}

/** What a guest answered to their invitation. */
export type GuestAnswer = "pending" | "accepted" | "declined";

/**
 * Someone on a booking's guest list, as `GET /bookings/:id` returns it in
 * `attendees`. `id` is absent until the server has the guest.
 */
export interface BookingGuest {
  id?: string;
  firstName: string;
  lastName: string;
  email?: string | null;
  inviteStatus?: GuestAnswer;
  /** Their account; null until a guest invited by email signs up. */
  userId?: string | null;
  checkedIn?: boolean;
  /** When their invitation went out, and when they answered (api#569). */
  invitedAt?: string | null;
  respondedAt?: string | null;
}

/** A guest as the citizen types them in; email is optional (api#542). */
export interface GuestInput {
  firstName: string;
  lastName: string;
  email?: string;
}

/**
 * Who can come to a booked event, as `GET /bookings/:id/visibility` answers
 * it to the citizen who booked (api#547). `maxOpenSpots` is the booked guests
 * not on the guest list.
 */
export interface BookingVisibilityResponse {
  visibility: "private" | "public";
  name: string | null;
  description: string | null;
  openSpots: number;
  maxOpenSpots: number;
}

/** The body of `PUT /bookings/:id/visibility`. */
export type BookingVisibilityBody =
  | { visibility: "private" }
  | {
      visibility: "public";
      name: string;
      description: string;
      openSpots: number;
    };

export type InvitationClaimDecision = "approved" | "declined";

/** Someone asking to use a guest's invitation from another account (api#840). */
export interface InvitationClaim {
  id: string;
  attendeeId: string;
  guestName: string;
  /** Their email is masked: it belongs to someone else. */
  requester: { name: string; photo: string | null; email: string | null };
  requestedAt: string;
}
