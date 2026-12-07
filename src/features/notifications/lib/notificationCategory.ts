/**
 * The tabs of the notifications page (app#492, the same as mobile#587).
 * Each notification belongs to exactly one category, worked out from its
 * `type` here, so the API needs no change and a type nobody knows still lands
 * somewhere (`account`). Keep this in step with the mobile app's
 * `notification_category.dart`.
 */
export const NOTIFICATION_TABS = [
  "all",
  "invitations",
  "bookings",
  "payments",
  "messages",
  "social",
  "account",
] as const;

export type NotificationTab = (typeof NOTIFICATION_TABS)[number];
export type NotificationCategory = Exclude<NotificationTab, "all">;

export const TAB_LABEL: Record<NotificationTab, string> = {
  all: "All",
  invitations: "Invitations",
  bookings: "Bookings",
  payments: "Payments",
  messages: "Messages",
  social: "Social",
  account: "Account",
};

/** The icon (Material Symbols) a notification of a kind wears by default. */
export const CATEGORY_ICON: Record<NotificationCategory, string> = {
  invitations: "mail",
  bookings: "event",
  payments: "payments",
  messages: "chat_bubble",
  social: "favorite",
  account: "person",
};

/** A guest asked to an event, a host hearing the answer, a package or venue offered. */
const INVITATION_TYPES = new Set([
  "booking_invitation",
  "booking_invitation_accepted",
  "booking_invitation_declined",
  "package_invite",
  "package_invite_reminder",
  "package_invite_expired",
  "venue_affiliation_invited",
]);

/** Reminders to pay, payouts, the investment and funding flow. */
const PAYMENT_TYPES = new Set([
  "payment_reminder",
  "payout",
  "public_event_pay_lapsed",
  "financial_capital",
  "funding_request_answered",
  "sponsorship_cancelled",
]);

/** Notices from FoxPassport and decisions on a studio or venue. */
const ACCOUNT_TYPES = new Set([
  "system",
  "partner_announcement",
  "venue_affiliation_applied",
  "venue_affiliation_approved",
  "venue_affiliation_rejected",
  "venue_affiliation_cancelled",
  "venue_affiliation_revoked",
]);

/**
 * The category of a notification of `type`. Total: an unknown type is an
 * `account` notice, so it is never lost.
 */
export function categoryOfType(type: string): NotificationCategory {
  const t = type.toLowerCase();
  if (INVITATION_TYPES.has(t)) return "invitations";
  if (
    PAYMENT_TYPES.has(t) ||
    t.startsWith("payment") ||
    t.startsWith("payout") ||
    t.startsWith("refund") ||
    t.startsWith("invoice") ||
    t.startsWith("investment_")
  ) {
    return "payments";
  }
  if (t.startsWith("message")) return "messages";
  if (
    t.startsWith("feed:") ||
    t === "new_follower" ||
    t.startsWith("follow_request")
  ) {
    return "social";
  }
  if (
    ACCOUNT_TYPES.has(t) ||
    t.startsWith("role_request") ||
    t.startsWith("identity_verification") ||
    t.startsWith("submission_")
  ) {
    return "account";
  }
  // Everything about an event, a booking, a match or a package application.
  if (
    t.startsWith("booking_") ||
    t.startsWith("event_") ||
    t.startsWith("public_event_") ||
    t.startsWith("match_") ||
    t.startsWith("package_") ||
    t.startsWith("marketplace_") ||
    t === "reschedule" ||
    t === "supplier_declined" ||
    t === "waitlist_spot_available"
  ) {
    return "bookings";
  }
  return "account";
}

/** True when a notification of `category` is shown under `tab`. */
export function inTab(
  tab: NotificationTab,
  category: NotificationCategory,
): boolean {
  return tab === "all" || tab === category;
}
