import api from "@/shared/lib/axios";

export interface EventTemplate {
  id: string;
  name: string;
  description: string;
  category: string;
  isPublic: boolean;
  targetCity?: string;
  targetState?: string;
  targetCountry?: string;
  createdAt: string;
  images: { id: string; url: string; name: string }[];
  templateVenues?: {
    venue?: { name?: string; city?: string; price?: number };
  }[];
  /** Held at one of the owner's Places instead of a venue (api#520): its
   * public fields only, never the street address. */
  place?: PublicPlace | null;
  owner?: {
    id: string;
    name: string;
    /** When an admin approved their government ID — the host card badge. */
    identityVerifiedAt?: string | null;
  };
  maxAttendees?: number | null;
  /** How the price is charged (api#858); absent from an older API: per day. */
  billing?: "per_day" | "per_event";
  /** What a per-event package sells for, fees included; its estimatedTotal. */
  eventPrice?: number | string | null;
  /** Booking windows (api#675), ISO UTC: verified Citizens from priority, everyone from public. */
  priorityOpenAt?: string | null;
  publicOpenAt?: string | null;
  currentAttendees?: number;
  estimatedTotal?: number;
  // The platform fee already inside estimatedTotal (API calculateTotalsBreakdown).
  platformFeeAmount?: number;
}

/** What anyone may see of a Place: name and area (API `PUBLIC_PLACE_SELECT`). */
export interface PublicPlace {
  id: string;
  name: string;
  city: string | null;
  state?: string | null;
  country?: string | null;
}

export interface TemplateResource {
  id: string;
  name: string;
  category: string;
  price: number;
  billingRate: string;
  images: { url: string }[];
  ownerId: string;
  lat?: number | null;
  lng?: number | null;
  description?: string | null;
}

/**
 * A package line's Supplier answer (api#462, api#469). Only the package's
 * owner and admins get `declineReason`, `declineNote` and `requestedAt`.
 */
export interface TemplateLineAnswer {
  id?: string;
  /** Set only when an accepted Supplier explicitly left this package. */
  supplierWithdrawnAt?: string | null;
  /** True when the Supplier was asked to join; any other line joined at once. */
  matched?: boolean;
  matchRequestStatus?:
    "pending" | "accepted" | "declined" | "secured" | "expired" | null;
  declineReason?: string | null;
  declineNote?: string | null;
  requestedAt?: string | null;
  /** An optional line is not needed to publish. */
  isOptional?: boolean;
  /** What the line is for, saved by the Event Foxer; says what's needed while no Supplier holds it. */
  description?: string | null;
}

export interface EventTemplateDetail extends EventTemplate {
  status?: string;
  cancellationPolicyId?: string | null;
  lat?: number | null;
  lng?: number | null;
  date?: string | null;
  /** Set by the admin when it was not approved. */
  rejectionReason?: string | null;
  templateVenues?: ({
    venue: TemplateResource & { mayorId?: string };
  } & TemplateLineAnswer)[];
  templateAssets?: ({ asset: TemplateResource } & TemplateLineAnswer)[];
  templateServices?: ({ service: TemplateResource } & TemplateLineAnswer)[];
}

export async function fetchTrendingTemplates(
  category?: string,
  limit = 8,
  city?: string,
): Promise<EventTemplate[]> {
  const params: Record<string, string | number> = { limit };
  if (category) params.category = category;
  if (city) params.city = city;
  const res = await api.get("/event-templates/browse", { params });
  const raw = res.data?.data ?? res.data?.templates ?? [];
  return Array.isArray(raw) ? raw : [];
}

/**
 * One entry of a package's History (GET /event-templates/:id/history): an
 * edit, an item added or removed, or a booking. People are names only; the
 * API never returns emails here.
 */
export interface PackageHistoryEntry {
  id: string;
  at: string;
  /** package.edit · package.item.add|remove · booking.created|paid|checkedIn|cancelled */
  action: string;
  actor: { id: string; name: string | null };
  changes?: Record<string, { from: unknown; to: unknown }>;
  kind?: "asset" | "service" | "venue";
  itemId?: string;
  itemName?: string | null;
  description?: string;
  bookingId?: string;
  guestCount?: number;
  startAt?: string;
  /** booking.paid: what the guest paid, in the platform currency. */
  amount?: number;
  refunded?: boolean;
  /** Settled by an admin's review of an Event nobody was checked in to. */
  byReview?: boolean;
  noShow?: boolean;
}

/** Newest first. Only the package's owner may read it. */
export async function fetchPackageHistory(
  templateId: string,
): Promise<PackageHistoryEntry[]> {
  const resp = await api.get(`/event-templates/${templateId}/history`);
  const data = resp.data?.data;
  return Array.isArray(data) ? data : [];
}
