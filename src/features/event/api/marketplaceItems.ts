import api from "@/shared/lib/axios";
import type { Id } from "@/shared/lib/api-types";
import type { SupplierDeclineReason } from "@/shared/types/eventEdit";

/**
 * Every value `EventAssetTransaction.status`/`EventServiceTransaction.status`
 * can hold. `pending` is a pre-attached item — it never goes through
 * confirmation at all (Design A); only ad-hoc items ever reach
 * `pending_provider_confirmation`. See the api repo's
 * TransactionStatusSvc for the full transition table this mirrors.
 */
export type LineItemStatus =
  | "pending"
  | "pending_provider_confirmation"
  | "approved"
  | "rejected"
  | "cancelled";

export interface EventLineItem {
  id: string;
  kind: "asset" | "service" | "venue";
  name: string;
  providerId: string;
  providerName?: string;
  /** The Supplier's own price. */
  agreedPrice: number;
  /** What the customer pays for it, every fee included. Null for a line
   * booked before fees were stored on it. */
  chargedAmount?: number | null;
  status: LineItemStatus;
  confirmationDeadline?: string | null;
  rejectionReason?: string | null;
}

export interface EventLineItemsResult {
  items: EventLineItem[];
  /** The event's booking id — `addAdHocItem` needs this, not the event id.
   * `EventRequestRepo.findById` already includes `bookings: true`. */
  bookingId?: string;
  clientId?: string;
  /** Whether the page's id is an event this viewer can see. False for a
   * public template (or an event they have no access to), where there are
   * no booked items or payment to show. */
  isEvent?: boolean;
}

function chargedAmount(line: any): number | null {
  const parts = [
    line.agreedPrice,
    line.commissionAmount,
    line.platformFeeAmount,
    line.processingFeeAmount,
  ];
  if (parts.some((part) => part == null)) return null;
  return (
    parts.reduce((sum, part) => sum + Math.round(Number(part) * 100), 0) / 100
  );
}

/**
 * Reuses the existing `GET /event-requests/:id` detail endpoint rather than
 * a new one — it already includes `assetTransactions`/`serviceTransactions`/
 * `venueTransactions` with the provider and item names, and Phase B's new
 * columns (`status` values, `confirmationDeadline`, `rejectionReason`) are
 * just additional scalars on rows that endpoint was already returning.
 */
export async function fetchEventLineItems(
  eventId: Id,
): Promise<EventLineItemsResult> {
  // The api now refuses this to anyone but the Event's client, its Owner, an
  // Organizer, or an admin (previously anyone signed in). This page is
  // reached by public browsing too, where that refusal is the expected
  // outcome, not a failure — so it reads the same as "nothing to show"
  // rather than surfacing an error state.
  let resp;
  try {
    resp = await api.get(`/event-requests/${eventId}`);
  } catch (err: any) {
    if (err?.response?.status === 404 || err?.response?.status === 403) {
      return { items: [], isEvent: false };
    }
    throw err;
  }
  const event = resp.data?.data;
  if (!event) return { items: [], isEvent: false };

  const assets: EventLineItem[] = (event.assetTransactions ?? []).map(
    (t: any) => ({
      id: t.id,
      kind: "asset" as const,
      name: t.asset?.name ?? "Gear",
      providerId: t.providerId,
      providerName: t.provider?.name,
      agreedPrice: Number(t.agreedPrice ?? 0),
      chargedAmount: chargedAmount(t),
      status: t.status,
      confirmationDeadline: t.confirmationDeadline ?? null,
      rejectionReason: t.rejectionReason ?? null,
    }),
  );
  const services: EventLineItem[] = (event.serviceTransactions ?? []).map(
    (t: any) => ({
      id: t.id,
      kind: "service" as const,
      name: t.service?.name ?? "Service",
      providerId: t.providerId,
      providerName: t.provider?.name,
      agreedPrice: Number(t.agreedPrice ?? 0),
      chargedAmount: chargedAmount(t),
      status: t.status,
      confirmationDeadline: t.confirmationDeadline ?? null,
      rejectionReason: t.rejectionReason ?? null,
    }),
  );
  const venues: EventLineItem[] = (event.venueTransactions ?? []).map(
    (t: any) => ({
      id: t.id,
      kind: "venue" as const,
      name: t.venue?.name ?? "Venue",
      providerId: t.providerId,
      providerName: t.provider?.name,
      agreedPrice: Number(t.agreedPrice ?? 0),
      chargedAmount: chargedAmount(t),
      status: t.status,
      confirmationDeadline: null,
      rejectionReason: null,
    }),
  );

  return {
    items: [...venues, ...assets, ...services],
    bookingId: event.bookings?.[0]?.id,
    clientId: event.clientId,
    isEvent: true,
  };
}

/**
 * Adds an ad-hoc marketplace asset/service to a booking, ahead of payment.
 * `Idempotency-Key` is generated client-side per attempt — a double-click
 * retries the exact same key, so the server returns the same result instead
 * of creating a second reservation. Requires the booking's own id (not the
 * event id) — see `useCheckoutStore`'s `draftBookingId`.
 */
export async function addAdHocItem(
  bookingId: Id,
  payload: { kind: "asset" | "service"; itemId: string; quantity?: number },
): Promise<EventLineItem> {
  const idempotencyKey =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID()
      : `${Date.now()}-${Math.random()}`;

  const resp = await api.post(`/bookings/${bookingId}/items`, payload, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  const t = resp.data?.data;
  return {
    id: t.id,
    kind: payload.kind,
    name: t.asset?.name ?? t.service?.name ?? "Item",
    providerId: t.providerId,
    agreedPrice: Number(t.agreedPrice ?? 0),
    status: t.status,
    confirmationDeadline: t.confirmationDeadline ?? null,
    rejectionReason: t.rejectionReason ?? null,
  };
}

/** What a listing would add to this booking's total, every fee included. */
export interface AddedItemPrice {
  itemId: string;
  currency: string;
  amount: number;
  newTotalAmount: number;
}

/** The API prices at most this many listings in one request. */
const PRICES_PER_REQUEST = 100;

export function fetchAddedItemPrices(
  bookingId: Id,
  kind: "asset" | "service",
  itemIds: string[],
): Promise<Map<string, AddedItemPrice>> {
  return pricesOf(`/bookings/${bookingId}/items/prices`, { kind }, itemIds);
}

/**
 * What each listing would add to a package that isn't booked yet, every fee
 * included, for one of its own units (a day, an hour, or once).
 */
export function fetchPackageExtraPrices(
  templateId: string,
  kind: "asset" | "service",
  itemIds: string[],
): Promise<Map<string, { itemId: string; currency: string; amount: number }>> {
  return pricesOf(
    "/bookings/package-extra-prices",
    { templateId, kind },
    itemIds,
  );
}

async function pricesOf<T extends { itemId: string }>(
  path: string,
  params: Record<string, string>,
  itemIds: string[],
): Promise<Map<string, T>> {
  const pages: string[][] = [];
  for (let i = 0; i < itemIds.length; i += PRICES_PER_REQUEST) {
    pages.push(itemIds.slice(i, i + PRICES_PER_REQUEST));
  }
  const answers = await Promise.all(
    pages.map((ids) =>
      api.get(path, { params: { ...params, itemIds: ids.join(",") } }),
    ),
  );
  return new Map(
    answers
      .flatMap((r) => (r.data?.data?.items ?? []) as T[])
      .map((price) => [price.itemId, price]),
  );
}

export type { SupplierDeclineReason };

/** A Supplier's answer when it says no: its reason, and its own words. */
export interface SupplierDeclineAnswer {
  reason: SupplierDeclineReason;
  /** Up to 300 characters; required for `other`. */
  note?: string;
}

/**
 * The single endpoint every non-add marketplace-item transition goes
 * through — confirm/reject (provider-only), decline a booked event
 * (provider-only, until it is paid; ADR 0010) and cancel
 * (booking-owner-only) all route through TransactionStatusSvc server-side,
 * which authorizes each action against who's actually calling, not which UI
 * button was clicked.
 *
 * On reject or decline, `answer` carries the Supplier's reason and note
 * (api#476); the API reads "already booked" as busy, so no `cause` is sent.
 */
export async function reviewLineItem(
  transactionId: string,
  type: "asset" | "service" | "venue",
  action: "confirm" | "reject" | "cancel" | "decline",
  answer?: SupplierDeclineAnswer,
): Promise<EventLineItem> {
  const saysNo = action === "reject" || action === "decline";
  const note = answer?.note?.trim();
  const resp = await api.patch(`/event-transactions/${transactionId}/review`, {
    type,
    action,
    ...(saysNo && answer ? { reason: answer.reason } : {}),
    ...(saysNo && answer && note ? { note } : {}),
  });
  return resp.data?.updated;
}

// ── Browsing for something to add ────────────────────────────────────────
// A separate, id-preserving fetch rather than reusing
// `features/search/api/search.ts`'s `fetchGearFoxers`/`fetchServiceFoxers` —
// those intentionally drop the raw asset/service id (`itemsToRows` maps to
// a display-only row), which is exactly the field `addAdHocItem` needs.

export interface BrowsableItem {
  id: string;
  name: string;
  category: string;
  price: number;
  billingRate: string;
  ownerName?: string;
  image?: string;
}

function toBrowsableItems(items: any[]): BrowsableItem[] {
  return items.map((item) => ({
    id: item.id,
    name: item.name,
    category: item.category,
    price: Number(item.price ?? 0),
    billingRate: item.billingRate,
    ownerName: item.owner?.name,
    image: item.images?.[0]?.url,
  }));
}

export async function browseAddableAssets(params?: {
  city?: string;
  category?: string;
}): Promise<BrowsableItem[]> {
  const resp = await api.get("/asset/browse", { params });
  return toBrowsableItems(resp.data?.data ?? []);
}

export async function browseAddableServices(params?: {
  city?: string;
  category?: string;
}): Promise<BrowsableItem[]> {
  const resp = await api.get("/service/browse", { params });
  return toBrowsableItems(resp.data?.data ?? []);
}

// ── Provider-facing dashboard ────────────────────────────────────────────

export interface ProviderLineItem {
  id: string;
  status: LineItemStatus;
  agreedPrice: number;
  confirmationDeadline?: string | null;
  /** `supplier_declined` / `supplier_declined_busy` once the Supplier declined. */
  rejectionReason?: string | null;
  /** The citizen's booking; `pending` until it is paid. */
  booking?: { status: string } | null;
  event: { name: string; startAt: string; client?: { name: string } };
  asset?: { name: string; images?: { url: string }[] };
  service?: { name: string; images?: { url: string }[] };
  /** A Mayor's venue row. */
  venue?: { name: string; images?: { url: string }[] };
  /** Set on a venue row: which venue's calendar a decline can block. */
  venueId?: string;
}

/**
 * Whether a Supplier can still decline a booked line: it is booked
 * (`pending` or `approved`) and nobody has paid, either because no citizen
 * booking is attached yet or because it is still `pending`. After payment
 * only the cancellation policy applies (ADR 0010 decision 1). Same rule as
 * the API (`assertNotPaid`) and mobile (`canDecline`).
 */
export const canDeclineBooked = (item: ProviderLineItem): boolean =>
  (item.status === "pending" || item.status === "approved") &&
  (!item.booking || item.booking.status === "pending");

/** Booked, but paid: declining is no longer offered. */
export const isPaidBooked = (item: ProviderLineItem): boolean =>
  (item.status === "pending" || item.status === "approved") &&
  !!item.booking &&
  item.booking.status !== "pending";

export interface ProviderDashboard {
  assets: ProviderLineItem[];
  services: ProviderLineItem[];
  venues: ProviderLineItem[];
  summary: { totalPending: number; totalApproved: number };
}

export async function fetchProviderMarketplaceItems(): Promise<ProviderDashboard> {
  const resp = await api.get("/event-transactions/provider");
  return (
    resp.data ?? {
      assets: [],
      services: [],
      venues: [],
      summary: { totalPending: 0, totalApproved: 0 },
    }
  );
}
