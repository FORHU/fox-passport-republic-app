// Host Dashboard Data Constants
import type { PackageStanding } from "@/shared/lib/packageStanding";

export interface ScheduleItem {
  id: number | string;
  title: string;
  startDay: number;
  endDay: number;
  type: "event" | "venue" | "inventory" | "service";
  color: string;
}

/**
 * Whether an event's venue is settled. `missing`: no venue picked;
 * `pending`: the venue owner hasn't answered the match request yet;
 * `declined`: they said no. Only `confirmed` needs no warning.
 */
export type VenueConfirmation =
  "confirmed" | "pending" | "declined" | "missing";

export interface EventItem {
  id: number | string;
  title: string;
  date: string;
  loc: string;
  type: string;
  /** The API's own status, as sent: draft, pending, published, rejected, archived. */
  status: string;
  /** The API's own value (api#165); null until the API sends it — then no venue line. */
  venueConfirmation: VenueConfirmation | null;
  /** Each Supplier's answer and what comes next (mobile#509 parity). */
  package: PackageStanding | null;
  booked: number | null;
  capacity: number | null;
  revenue: number | null;
  img: string;
  isPublic?: boolean;
}

export interface VenueItem {
  id: number | string;
  title: string;
  type: string;
  loc: string;
  cap: string;
  status: string;
  bookings: string | null;
  revenue: number | null;
  img: string;
  /** Why an admin rejected it; only sent to the owner (D6). */
  rejectionReason?: string | null;
}

export interface InventoryItem {
  id: number | string;
  name: string;
  // category may be string (label or slug) or a structured response from API
  category: string | { name?: string };
  status: string;
  img: string | null;
  /** Why an admin rejected it; only sent to the owner (D6). */
  rejectionReason?: string | null;
}

export interface ServiceItem {
  id: number | string;
  name: string;
  /** In the platform currency — rendered with <Money>, which converts it. */
  price: number;
  /** Billing unit shown after the price, e.g. "per_hour". */
  priceUnit?: string;
  status: string;
  icon: string;
  color: string;
  img?: string;
  category?: string;
  tags?: string[];
  city?: string;
  isWillingToTravel?: boolean;
  /** Why an admin rejected it; only sent to the owner (D6). */
  rejectionReason?: string | null;
}

export interface PendingRequest {
  id: number | string;
  name: string;
  avatar: string;
  request: string;
  time: string;
}

export interface ActivityItem {
  id: number | string;
  type: "booking" | "venue" | "inventory";
  title: string;
  description: string;
  time: string;
}

export const SCHEDULE_ITEMS: ScheduleItem[] = [];

export const INITIAL_EVENTS: EventItem[] = [];

export const INITIAL_VENUES: VenueItem[] = [];

export const INITIAL_INVENTORY: InventoryItem[] = [];

export const INITIAL_SERVICES: ServiceItem[] = [];

export const PENDING_REQUESTS: PendingRequest[] = [];

export const KPI_DATA = [
  {
    id: "earnings",
    label: "Total Earnings",
    value: "—",
    trend: "0%",
    trendLabel: "from last month",
    icon: "payments",
    iconColor: "text-accent",
    iconBg: "bg-accent/10",
    barColor: "bg-accent",
    glowColor: "#C4E85A",
    barWidth: "0%",
  },
  {
    id: "guests",
    label: "Guests & Attendees",
    value: "0",
    trend: "0%",
    trendLabel: "vs last month",
    icon: "groups",
    iconColor: "text-purple-500",
    iconBg: "bg-purple-500/10",
    barColor: "bg-purple-500",
    glowColor: "#A3A8F5",
    barWidth: "0%",
  },
  {
    id: "views",
    label: "Listing Views",
    value: "0",
    trend: "0%",
    trendLabel: "All listings",
    icon: "visibility",
    iconColor: "text-pink-500",
    iconBg: "bg-pink-500/10",
    barColor: "bg-pink-500",
    glowColor: "#A3A8F5",
    barWidth: "0%",
    trendType: "flat",
  },
  {
    id: "rating",
    label: "Overall Rating",
    value: "0.0",
    icon: "star",
    iconColor: "text-yellow-500",
    iconBg: "bg-yellow-400/15",
    barColor: "bg-yellow-400",
    glowColor: "#E8B54D",
    barWidth: "0%",
    isRating: true,
  },
];

// Status options for different types
export const STATUS_OPTIONS = {
  // None: an event's status comes from review (submit, approve, reject), so
  // its badge only displays it. The old list ("Ongoing", "Completed", ...)
  // matched no API status and changed nothing but the screen.
  event: [] as string[],
  venue: ["draft", "pending", "available", "rejected", "archived"],
  inventory: ["available", "reserved", "unavailable"],
  service: ["active", "paused", "unavailable"],
};

/** Statuses that admin review sets, so the owner can't pick another. */
const REVIEW_STATUSES = ["draft", "pending", "pending review", "rejected"];

/**
 * Whether the owner may change a listing's status from its badge. A draft,
 * pending or rejected listing goes through review (the edit page treats
 * these as "needs review"), so its badge is a label. Takes the API's value
 * ("pending_review") or a display label ("Draft").
 */
export function canOwnerSetStatus(status: unknown): boolean {
  const s = String(status ?? "")
    .trim()
    .toLowerCase()
    .replace(/_/g, " ");
  return !REVIEW_STATUSES.includes(s);
}

/**
 * What the Gear and Talent lists can be filtered by: the statuses an owner
 * can set, plus the two a listing passes through before approval. Kept apart
 * from STATUS_OPTIONS, which is also StatusBadge's "change status" menu and
 * must not offer these.
 */
export const FILTER_STATUS_OPTIONS = {
  // The API's EventTemplateStatus, in the order an event moves through it.
  event: ["draft", "pending", "published", "rejected", "archived"],
  inventory: ["draft", "pending", ...STATUS_OPTIONS.inventory],
  service: ["draft", "pending", ...STATUS_OPTIONS.service],
};

export type StatusType = "event" | "venue" | "inventory" | "service";
