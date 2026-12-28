import api from "@/shared/lib/axios";
import type { ServiceSession } from "@/features/booking/lib/serviceSessions";
import type {
  BookingChangeQuote,
  BookingEditRequest,
  BookingGuest,
  BookingKind,
  BookingVisibilityBody,
  BookingVisibilityResponse,
  GuestInput,
  InvitationClaim,
  InvitationClaimDecision,
} from "@/features/booking/types/booking.types";

/** Who a scan was for, as the door shows them. */
export interface ScannedPerson {
  name: string;
  photo: string | null;
}

/**
 * What scanning a citizen's personal QR at the door came back with (api#605):
 * the person is in; they are on two events now and the door picks one; or a
 * guest said no and is stopped until they say yes.
 */
export type CheckInPersonResult =
  | {
      status: "checked_in";
      person: ScannedPerson;
      event: { id: string; name: string | null };
      bookingId: string;
      role: "booker" | "guest";
      payoutTriggered: boolean;
    }
  | {
      status: "choose";
      person: { name: string };
      choices: {
        eventId: string;
        eventName: string | null;
        startAt: string;
        endAt: string;
      }[];
    }
  | {
      status: "declined";
      person: ScannedPerson;
      event: { id: string; name: string | null };
      bookingId: string;
    };

// Door team: scan a citizen's own QR. Checking in also settles the booking
// (attended, payout released) on the first person in.
export async function checkInPerson(input: {
  personalCode: string;
  /** Once the door knows which event, or after a choice. */
  eventId?: string;
  /** A declined guest's yes. */
  changeAnswer?: boolean;
}): Promise<CheckInPersonResult> {
  const resp = await api.patch("/bookings/check-in/person", input);
  return resp.data?.data;
}

// 0. Fetch a single public (approved) EventTemplate
export async function getPublicTemplate(templateId: string) {
  const resp = await api.get(`/event-templates/browse/${templateId}`);
  return resp.data?.data;
}

// 0a. Fetch own draft/template (auth-protected — works for drafts too)
export async function getOwnTemplate(templateId: string) {
  const resp = await api.get(`/event-templates/${templateId}`);
  return resp.data?.template;
}

// 0b. Book directly from an approved EventTemplate
export async function bookFromTemplate(payload: {
  templateId: string;
  guestCount: number;
  startAt: string;
  endAt: string;
  excludedAssetIds?: string[];
  excludedServiceIds?: string[];
  excludedVenueIds?: string[];
  /** The total shown; the API refuses the booking if it has changed. */
  quotedTotal: number;
}): Promise<{
  booking: { id: string; totalAmount?: number | string };
  eventId: string;
}> {
  // Event.totalAmount is server-computed from the template's items + host
  // markup (see api docs/adr/0001) — the endpoint rejects a client-supplied
  // totalAmount outright, so it must never be part of this payload.
  const resp = await api.post("/bookings/from-template", payload);
  return resp.data?.data;
}

// 1. Create Draft Event Context
export async function createCheckoutEventContext(payload: {
  venueId: string;
  name: string;
  totalPrice: number;
  guestCount: number;
}) {
  const eventPayload = {
    venueId: payload.venueId,
    name: payload.name,
    description: "System generated event for direct venue booking",
    eventType: "other",
    startDatetime: new Date().toISOString(),
    endDatetime: new Date(Date.now() + 86400000).toISOString(),
    maxAttendees: payload.guestCount,
    totalPrice: payload.totalPrice,
    currency: "PHP",
  };

  const resp = await api.post("/event-requests", eventPayload);
  return resp.data?.data;
}

// 2. Draft the Booking
export async function draftBooking(payload: {
  eventId: string;
  guestCount: number;
  totalAmount: number;
}) {
  const resp = await api.post("/bookings/draft", payload);
  return resp.data?.data;
}

// 3. Guest list (api#542). Only the citizen who booked may change it; the
// API refuses a locked list, an email already on it, and more guests than
// the booking's guestCount, so these calls never need to check that first.

/** Adds several guests at once: all of them, or none. */
export async function appendAttendees(
  bookingId: string,
  attendees: GuestInput[],
): Promise<BookingGuest[]> {
  const resp = await api.put(`/bookings/${bookingId}/attendees`, {
    attendees: attendees.map(toGuestBody),
  });
  return resp.data?.data;
}

/** Adds one guest to a booking's guest list. */
export async function addGuest(
  bookingId: string,
  guest: GuestInput,
): Promise<BookingGuest> {
  const resp = await api.post(
    `/bookings/${bookingId}/attendees`,
    toGuestBody(guest),
  );
  return resp.data?.data;
}

/** Removes a guest from the guest list they are on. */
export async function removeGuest(attendeeId: string): Promise<void> {
  await api.delete(`/bookings/attendees/${attendeeId}`);
}

// Who can come (api#547): private, or public with a name, a description and
// open spots. Only the citizen who booked may read or change it; the API
// refuses open spots that don't fit beside the guest list.

/** Reads who can come to a booking. */
export async function fetchBookingVisibility(
  bookingId: string,
): Promise<BookingVisibilityResponse> {
  const resp = await api.get(`/bookings/${bookingId}/visibility`);
  return resp.data?.data;
}

/**
 * Saves who can come. Saving a public event asks the venue owner to agree,
 * and the booking is paid only once they do (api#578).
 */
export async function saveBookingVisibility(
  bookingId: string,
  body: BookingVisibilityBody,
): Promise<BookingVisibilityResponse> {
  const resp = await api.put(`/bookings/${bookingId}/visibility`, body);
  return resp.data?.data;
}

/**
 * A new invitation link for one guest (api#569, app#456): the old one stops
 * working. The citizen who booked only.
 */
export async function resendInvitation(attendeeId: string): Promise<void> {
  await api.post(`/bookings/attendees/${attendeeId}/invitation/resend`);
}

/**
 * Who asks to use one of this booking's invitations from another account
 * (api#840). The citizen who booked only. An API without it yet has none.
 */
export async function fetchInvitationClaims(
  bookingId: string,
): Promise<InvitationClaim[]> {
  try {
    const resp = await api.get(`/bookings/${bookingId}/invitation-claims`);
    return Array.isArray(resp.data?.data) ? resp.data.data : [];
  } catch (e) {
    if ((e as { response?: { status?: number } }).response?.status === 404) {
      return [];
    }
    throw e;
  }
}

export async function decideInvitationClaim(
  claimId: string,
  decision: InvitationClaimDecision,
): Promise<void> {
  await api.patch(`/bookings/invitation-claims/${claimId}`, { decision });
}

/**
 * Closes a booking's guest list, so the event's host sees who is on it, or
 * opens it again (api#551). The API allows it only to the citizen who booked,
 * while the booking is live and the event hasn't started.
 */
export async function setGuestListLocked(
  bookingId: string,
  locked: boolean,
): Promise<void> {
  await api.post(
    locked
      ? `/bookings/${bookingId}/finalize`
      : `/bookings/${bookingId}/reopen-guests`,
  );
}

// The API rejects an empty email string, so an email nobody typed is left out.
function toGuestBody({ firstName, lastName, email }: GuestInput) {
  const mail = email?.trim();
  return {
    firstName: firstName.trim(),
    lastName: lastName.trim(),
    ...(mail ? { email: mail } : {}),
  };
}

// 4. Create Stripe Payment Intent. The server decides what is charged: the
// booking's total less what is paid, in the currency of its country
// (api#559). Sending an amount only risks a 409 AMOUNT_MISMATCH, so none is
// sent; the response says what the card will be charged.
export async function createPaymentIntent(payload: {
  bookingId: string;
  description?: string;
}): Promise<{
  clientSecret: string;
  paymentIntentId: string;
  amount: number;
  currency: string;
}> {
  const resp = await api.post("/payments/create-intent", payload);
  return resp.data?.data;
}

export interface BookingBalance {
  totalAmount: number;
  paidAmount: number;
  remainingBalance: number;
  currency: string;
  /** Open, with something left to pay. */
  payable: boolean;
}

export interface SupplierWithdrawalPriceReview {
  status: "pending";
  previousTotal: number;
  revisedTotal: number | null;
  currency: string;
  itemName: string;
  createdAt: string;
}

export async function fetchSupplierWithdrawalPriceReview(
  bookingId: string,
): Promise<SupplierWithdrawalPriceReview | null> {
  const resp = await api.get(
    `/bookings/${bookingId}/supplier-withdrawal-price-review`,
  );
  return resp.data?.data ?? null;
}

export async function acceptSupplierWithdrawalPriceReview(
  bookingId: string,
): Promise<{ previousTotal: number; totalAmount: number; currency: string }> {
  const resp = await api.post(
    `/bookings/${bookingId}/supplier-withdrawal-price-review/accept`,
  );
  return resp.data?.data;
}

// What is paid and what is left on a booking of any kind, from the same
// numbers create-intent charges.
export async function fetchBookingBalance(
  bookingId: string,
): Promise<BookingBalance> {
  const resp = await api.get(`/payments/booking/${bookingId}/balance`);
  return resp.data?.data;
}

// 5. Confirm Booking after Payment (records the payment in our system).
// The server verifies `transactionId` with Stripe itself before trusting
// any of this — a failure here is expected whenever the webhook already
// settled it first, so every caller treats it as a courtesy, not the
// source of truth (see BookingSvc.confirmPayment).
export async function confirmBookingPayment(
  bookingId: string,
  paymentIntentId: string,
  amount: number,
) {
  const resp = await api.post(`/bookings/${bookingId}/confirm`, {
    amount,
    method: "stripe",
    transactionId: paymentIntentId,
  });
  return resp.data?.data;
}

// 6. Fetch a single booking by ID (full details with payments + event info)
export async function fetchBookingById(bookingId: string) {
  const resp = await api.get(`/bookings/${bookingId}`);
  return resp.data?.data;
}

// 7. Check cancellation eligibility and refund estimate
export async function checkCancelEligibility(bookingId: string): Promise<{
  eligible: boolean;
  refundPercent: number;
  totalPaid: number;
  /** What the percentage is of; older APIs don't send it. */
  stillBooked?: number;
  estimatedRefund: number;
  message: string;
  hoursUntilStart: number;
}> {
  const resp = await api.post(`/bookings/${bookingId}/cancel/check`);
  return resp.data?.data;
}

// 8. Cancel a booking and process refunds
export async function cancelBooking(bookingId: string): Promise<{
  booking: any;
  refunds: any[];
}> {
  const resp = await api.post(`/bookings/${bookingId}/cancel`);
  return resp.data?.data;
}

// --- Service & Asset Booking Flow ---

/**
 * The API's price for one booking before it is made (api#850):
 * `subtotalAmount - discountAmount + platformFeeAmount = totalAmount`. The
 * booking is priced the same way, so show these and work nothing out.
 */
export interface PriceQuote {
  itemsTotal: number;
  subtotalAmount: number;
  discountAmount: number;
  voucherId: string | null;
  voucherCode: string | null;
  platformFeeAmount: number;
  totalAmount: number;
  currency: string;
  /** The listing's unit ("hourly", "one_time"); a package is "daily". */
  billingRate: string;
  unitPrice: number;
  /** How many units the dates are charged for. */
  periods: number;
  quantity: number;
  startAt: string;
  endAt: string;
  /** A service's sessions, in time order (api#857). */
  sessions?: ServiceSession[];
}

export interface PackagePriceQuote extends PriceQuote {
  /** The total with every optional item in. */
  fullTotalAmount: number;
  /** What each optional item adds to the total for these dates. */
  optionalItems: {
    id: string;
    kind: string;
    totalAmount: number;
    included: boolean;
  }[];
}

export async function previewPackagePrice(params: {
  templateId: string;
  startAt: string;
  endAt: string;
  excludedAssetIds: string[];
  excludedServiceIds: string[];
}): Promise<PackagePriceQuote> {
  const resp = await api.get("/bookings/package-price-preview", {
    params: {
      ...params,
      excludedAssetIds: params.excludedAssetIds.join(","),
      excludedServiceIds: params.excludedServiceIds.join(","),
    },
  });
  return resp.data?.data;
}

export async function previewAssetBookingPrice(params: {
  assetId: string | number;
  startDate: string;
  endDate: string;
  quantity: number;
  voucherCode?: string;
}): Promise<PriceQuote> {
  const resp = await api.get("/asset/bookings/price-preview", { params });
  return resp.data?.data;
}

/**
 * A service's price for one stretch (`scheduledDate`/`endDate`) or for
 * separate `sessions` (api#857), which it is charged for without the gaps.
 */
export async function previewServiceBookingPrice({
  sessions,
  ...params
}: {
  serviceId: string | number;
  scheduledDate?: string;
  endDate?: string;
  sessions?: ServiceSession[];
  voucherCode?: string;
}): Promise<PriceQuote> {
  const resp = await api.get("/service/bookings/price-preview", {
    params: sessions
      ? { ...params, sessions: JSON.stringify(sessions) }
      : params,
  });
  return resp.data?.data;
}

export async function bookService(payload: {
  serviceId: string | number;
  scheduledDate?: string;
  endDate?: string;
  /** In place of one `scheduledDate`–`endDate` (api#857). */
  sessions?: ServiceSession[];
  guestCount?: number;
  location: string;
  notes?: string;
  /** The total shown; the API refuses the booking if it has changed. */
  quotedTotal: number;
  voucherCode?: string;
}): Promise<{ id: string; totalAmount: number }> {
  const resp = await api.post("/service/bookings", payload);
  return resp.data?.data ?? resp.data;
}

export async function bookAsset(payload: {
  assetId: string | number;
  startDate: string;
  endDate: string;
  quantity: number;
  fulfillmentType: "delivery" | "pickup";
  deliveryAddress?: string;
  notes?: string;
  /** The total shown; the API refuses the booking if it has changed. */
  quotedTotal: number;
  voucherCode?: string;
}): Promise<{ id: string; totalAmount: number }> {
  const resp = await api.post("/asset/bookings", payload);
  return resp.data?.data ?? resp.data;
}

export async function confirmServiceBooking(
  bookingId: string,
  paymentIntentId: string,
  amount: number,
) {
  const resp = await api.post(`/service/bookings/${bookingId}/confirm`, {
    amount,
    method: "stripe",
    transactionId: paymentIntentId,
  });
  return resp.data?.data;
}

export async function confirmAssetBooking(
  bookingId: string,
  paymentIntentId: string,
  amount: number,
) {
  const resp = await api.post(`/asset/bookings/${bookingId}/confirm`, {
    amount,
    method: "stripe",
    transactionId: paymentIntentId,
  });
  return resp.data?.data;
}

export async function fetchServiceBooking(id: string) {
  const resp = await api.get(`/service/bookings/${id}`);
  return resp.data?.data;
}

export async function fetchAssetBooking(id: string) {
  const resp = await api.get(`/asset/bookings/${id}`);
  return resp.data?.data;
}

export async function confirmArrival(type: "service" | "asset", id: string) {
  const resp = await api.patch(`/${type}/bookings/${id}/confirm-arrival`);
  return resp.data?.data;
}

export async function reportNoShow(type: "service" | "asset", id: string) {
  const resp = await api.patch(`/${type}/bookings/${id}/dispute`);
  return resp.data?.data;
}

// The citizen cancels their own gear/talent booking. Refund is prorated by
// the listing's own cancellation policy (see AssetBookingSvc/
// ServiceBookingSvc's cancelWithRefund) — unlike `providerCancelBooking`
// below, which is always a full refund since the provider caused it.
export async function cancelItemBooking(
  type: "service" | "asset",
  id: string,
): Promise<{
  booking: any;
  refund: { amount: number; status: string } | null;
}> {
  const resp = await api.delete(`/${type}/bookings/${id}`);
  return resp.data?.data ?? resp.data;
}

// The owner cancels because they can't deliver (gear broke, double-booked,
// etc.) — always a full refund, unlike the citizen-side `cancelBooking`.
export async function providerCancelBooking(
  type: "service" | "asset",
  id: string,
  reason: string,
) {
  const resp = await api.patch(`/${type}/bookings/${id}/provider-cancel`, {
    reason,
  });
  return resp.data?.data;
}

// ── Booking Edit Requests — propose/approve/decline a guest-count or date
// change on an existing paid Asset/Service booking. ──────────────────────

export interface BookingChange {
  bookingKind: BookingKind;
  bookingId: string;
  proposedQuantity?: number;
  proposedGuestCount?: number;
  proposedStartDate?: string;
  proposedEndDate?: string;
}

/** The API sends stored amounts as text ("500.00"). */
const toEditRequest = (raw: BookingEditRequest): BookingEditRequest => ({
  ...raw,
  currentTotalAmount: Number(raw.currentTotalAmount),
  proposedTotalAmount: Number(raw.proposedTotalAmount),
  priceDelta: Number(raw.priceDelta),
});

/** What a change would cost, without asking for it (api#851). */
export async function previewBookingChange(
  change: BookingChange,
): Promise<BookingChangeQuote> {
  const resp = await api.post("/booking-edit-requests/preview", change);
  return resp.data?.data;
}

/**
 * `quotedDelta` is the price difference that was on screen. If it has moved
 * since, nothing is asked for: 409 `PRICE_CHANGED`.
 */
export async function createBookingEditRequest(
  payload: BookingChange & { quotedDelta: number; reason?: string },
): Promise<BookingEditRequest> {
  const resp = await api.post("/booking-edit-requests", payload);
  return toEditRequest(resp.data?.data);
}

export async function getBookingEditRequest(
  bookingKind: BookingKind,
  bookingId: string,
): Promise<BookingEditRequest | null> {
  const resp = await api.get("/booking-edit-requests", {
    params: { bookingKind, bookingId },
  });
  return resp.data?.data ? toEditRequest(resp.data.data) : null;
}

export async function approveBookingEditRequest(
  id: string,
): Promise<BookingEditRequest> {
  const resp = await api.patch(`/booking-edit-requests/${id}/approve`);
  return toEditRequest(resp.data?.data);
}

export async function declineBookingEditRequest(
  id: string,
  declineReason?: string,
): Promise<BookingEditRequest> {
  const resp = await api.patch(`/booking-edit-requests/${id}/decline`, {
    declineReason,
  });
  return toEditRequest(resp.data?.data);
}

export async function withdrawBookingEditRequest(
  id: string,
): Promise<BookingEditRequest> {
  const resp = await api.patch(`/booking-edit-requests/${id}/withdraw`);
  return toEditRequest(resp.data?.data);
}

export async function confirmBookingEditDeltaPayment(
  id: string,
): Promise<BookingEditRequest> {
  const resp = await api.post(
    `/booking-edit-requests/${id}/confirm-delta-payment`,
  );
  return toEditRequest(resp.data?.data);
}

export {
  fetchTemplateAvailability,
  fetchServiceAvailability,
  fetchAssetAvailability,
} from "@/shared/api/availability";

// 6. Direct Venue Booking — creates Event + VenueTransaction + Booking in one call
export async function bookVenueDraft(payload: {
  venueId: string;
  startDate: string;
  endDate: string;
  guestCount: number;
  /** The total shown; the API refuses the booking if it has changed. */
  quotedTotal: number;
  specialRequests?: string;
  voucherCode?: string;
}): Promise<{ bookingId: string }> {
  const resp = await api.post("/bookings/draft", payload);
  return { bookingId: resp.data?.data?.id };
}

export interface VenueBookingPricePreview extends PriceQuote {
  /** True once `guestCount` exceeds the venue's capacity — this booking
   *  would need the Venue Foxer's approval, not just payment. */
  needsApproval: boolean;
  extraGuests: number;
  /** The part of the price for guests over the venue's capacity. */
  extraGuestsAmount: number;
}

export async function previewVenueBookingPrice(params: {
  venueId: string;
  startDate: string;
  endDate: string;
  guestCount: number;
  voucherCode?: string;
}): Promise<VenueBookingPricePreview> {
  const resp = await api.get("/bookings/venue-price-preview", { params });
  return resp.data?.data;
}

export {
  type ScheduleConflict,
  fetchScheduleConflicts,
} from "@/shared/api/schedule-conflicts";

export async function fetchUserBookings(
  userId: string,
  page = 1,
  limit = 4,
): Promise<{
  bookings: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const resp = await api.get(
    `/bookings/user/${userId}?page=${page}&limit=${limit}`,
  );
  return {
    bookings: resp.data?.data ?? [],
    pagination: resp.data?.pagination ?? {
      page,
      limit,
      total: 0,
      totalPages: 0,
    },
  };
}

/**
 * Every booking of yours still ahead (not cancelled or completed, starting
 * from now), soonest first, with its event. Unpaged: the server sorts it, so
 * the list can show what's coming up without depending on which page is open.
 */
export async function fetchUpcomingBookings(): Promise<any[]> {
  const resp = await api.get("/bookings/upcoming");
  return resp.data?.data ?? [];
}

// Bookings other citizens made on events *you* organize — the counterpart to
// fetchUserBookings, which only ever returns bookings you made yourself.
export async function fetchReceivedBookings(
  hostId: string,
  page = 1,
  limit = 4,
): Promise<{
  bookings: any[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const resp = await api.get(
    `/bookings?hostId=${hostId}&page=${page}&limit=${limit}`,
  );
  return {
    bookings: resp.data?.data ?? [],
    pagination: resp.data?.pagination ?? {
      page,
      limit,
      total: 0,
      totalPages: 0,
    },
  };
}

export async function fetchFoxerBookings(ownerId: string) {
  const [svcResp, assetResp] = await Promise.all([
    api.get(`/service/bookings?ownerId=${ownerId}`),
    api.get(`/asset/bookings?ownerId=${ownerId}`),
  ]);
  return {
    services: svcResp.data?.data ?? [],
    assets: assetResp.data?.data ?? [],
  };
}

// ── Admin: Disputes & Refunds ────────────────────────────────────────────────

export interface DisputeRecord {
  id: string;
  bookingId: string;
  bookingType: "service" | "asset" | "event";
  reason: string;
  description?: string;
  status: "pending" | "approved" | "rejected" | "refunded" | "refund_failed";
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
  adminNotes?: string;
  citizen: { id: string; name: string; email: string };
  booking: {
    totalAmount: number;
    status: string;
    scheduledDate?: string;
    startAt?: string;
    service?: { name: string };
    asset?: { name: string };
    event?: { name: string };
  };
  refunds?: RefundRecord[];
}

export interface RefundRecord {
  id: string;
  bookingId: string;
  amount: number;
  status: "pending" | "succeeded" | "completed" | "failed";
  method: string;
  failureReason?: string;
  adminNotes?: string;
  createdAt: string;
  processedAt?: string;
}

export async function fetchDisputedBookings(): Promise<DisputeRecord[]> {
  const resp = await api.get("/admin/disputes");
  return resp.data?.data ?? [];
}

// A reject needs a reason, 10 to 1,000 characters (D6, api#795; app#630).
export async function resolveDispute(
  disputeId: string,
  action: "approve" | "reject",
  reason?: string,
): Promise<DisputeRecord> {
  const resp = await api.patch(`/admin/disputes/${disputeId}/resolve`, {
    action,
    ...(action === "reject" ? { reason: reason?.trim() } : {}),
  });
  return resp.data?.data;
}

export async function retryRefund(refundId: string): Promise<RefundRecord> {
  const resp = await api.post(`/admin/refunds/${refundId}/retry`);
  return resp.data?.data;
}

/**
 * Itemized refund for a single asset/service transaction. Sent by Stripe, and
 * the amount is validated against what's left refundable on that line item.
 */
export async function issueItemizedRefund(
  transactionId: string,
  payload: { kind: "asset" | "service"; amount: number; reason: string },
  idempotencyKey: string,
): Promise<
  RefundRecord & {
    assetTransactionId?: string;
    serviceTransactionId?: string;
    alreadyPaidOutWarning?: boolean;
  }
> {
  const resp = await api.post(
    `/admin/transactions/${transactionId}/refund`,
    payload,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return resp.data?.data;
}

/** Refund an event or venue booking through Stripe (api#939). */
export async function issueBookingRefund(
  bookingId: string,
  payload: {
    amount: number;
    reason: string;
    for: "booking" | "line" | "platform";
    lineId?: string;
  },
  idempotencyKey: string,
): Promise<{
  sent: number;
  failed: number;
  refunds: RefundRecord[];
}> {
  const resp = await api.post(
    `/admin/bookings/${encodeURIComponent(bookingId)}/refund`,
    payload,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return resp.data?.data;
}

export interface UnassignedDashboardRefund {
  refundId: string;
  amount: number;
  currency: string;
  refundedAt: string;
  stripeRefundId: string | null;
  bookingIds: string[];
  sponsorshipId: string | null;
  items: Array<{ id: string; name: string | null; paid: number }>;
}

/** Dashboard refunds whose payout deduction still needs an admin attribution. */
export async function fetchUnassignedDashboardRefunds(): Promise<
  UnassignedDashboardRefund[]
> {
  const resp = await api.get("/admin/refunds/unassigned");
  return resp.data?.data ?? [];
}

export async function assignDashboardRefund(
  refundId: string,
  payload: { for: "line"; lineId: string } | { for: "booking" | "platform" },
): Promise<RefundRecord> {
  const resp = await api.post(
    `/admin/refunds/${encodeURIComponent(refundId)}/assign`,
    payload,
  );
  return resp.data?.data;
}

export async function fetchRefundHistory(params?: {
  status?: string;
  page?: number;
  limit?: number;
}): Promise<{
  refunds: RefundRecord[];
  pagination: {
    page: number;
    limit: number;
    total: number;
    totalPages: number;
  };
}> {
  const qs = new URLSearchParams();
  if (params?.status) qs.set("status", params.status);
  if (params?.page) qs.set("page", String(params.page));
  if (params?.limit) qs.set("limit", String(params.limit));
  const resp = await api.get(
    `/admin/refunds${qs.toString() ? `?${qs.toString()}` : ""}`,
  );
  return {
    refunds: resp.data?.data ?? [],
    pagination: resp.data?.pagination ?? {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 0,
    },
  };
}
