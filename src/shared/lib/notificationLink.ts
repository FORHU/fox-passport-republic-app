import type { Notification } from "@/shared/types/notification";

export interface NotificationLink {
  /** Where clicking the notification goes; null when it leads nowhere. */
  href: string | null;
  /** The post it points at was deleted, so there is nothing to open. */
  unavailable: boolean;
  /** What to tell the user instead of opening anything; null when nothing. */
  notice: string | null;
}

const nowhere: NotificationLink = {
  href: null,
  unavailable: false,
  notice: null,
};

const to = (href: string): NotificationLink => ({
  href,
  unavailable: false,
  notice: null,
});

function str(value: unknown): string | null {
  return typeof value === "string" && value.length > 0 ? value : null;
}

/**
 * Links older API versions stored with a notification that name no page here
 * (app#383), so following them opened the 404 page. The API writes the right
 * paths now; these rows are already in the database, so they are repaired when
 * read. Returns the link to follow, or null when nothing can be inferred.
 */
function repairLegacyLink(link: string): string | null {
  // `/bookings/:id` and `/host/bookings/:id` -> `/booking/:id` (query and hash kept).
  const booking = /^\/(?:host\/)?bookings\/([^/?#]+)(.*)$/.exec(link);
  if (booking) return `/booking/${booking[1]}${booking[2]}`;

  // No page per proposal; the dashboard lists them.
  if (/^\/partnerships\/[^/?#]+/.test(link)) {
    return "/creator-dashboard/partnerships";
  }

  // There is no invoice page and the id does not say what was paid for.
  if (/^\/invoices\/[^/?#]+/.test(link)) return null;

  return link;
}

/** `/republic?postId=…[&commentId=…]`, the post's detail modal on the feed. */
export function republicPostHref(postId: string, commentId?: string | null) {
  const params = new URLSearchParams({ postId });
  if (commentId) params.set("commentId", commentId);
  return `/republic?${params.toString()}`;
}

/**
 * Where a notification leads when clicked. An explicit `metadata.link` (set by
 * booking, application and other notifications) wins. A Republic notification
 * opens its post, scrolled to the comment or reply it is about, from the API's
 * `target`, or from `metadata` when `target` is missing (an older API).
 *
 * A deleted post is reported as `unavailable` instead of linked. When a
 * comment is involved the API can't say which of the two is gone, so the link
 * is kept: the Republic page explains if the post or the comment is missing.
 */
export function getNotificationLink(n: Notification): NotificationLink {
  // The host took this guest off a public event: the booking isn't theirs any
  // more, so say so rather than open nothing (api#600).
  if (n.type === "PUBLIC_EVENT_REMOVED") {
    return { ...nowhere, notice: REMOVED_FROM_EVENT_MESSAGE };
  }

  // A match request step opens that request on the web (app#445). The API's
  // stored link is the Passport, which mobile keeps using for now.
  if (n.type === "MATCH_REQUEST_STATE_CHANGED") {
    const id = str(n.metadata?.matchRequestId);
    if (id) return to(`/match-requests/${encodeURIComponent(id)}`);
  }

  const stored = str(n.metadata?.link);
  const link = stored ? repairLegacyLink(stored) : null;
  if (link) return to(link);
  // A stored link with no destination (an old invoice link) leads nowhere,
  // not to the Republic fallbacks below: they only suit feed notifications.
  if (stored) return nowhere;

  if (n.target) {
    const { postId, commentId, available } = n.target;
    if (!available && !commentId) {
      return {
        href: null,
        unavailable: true,
        notice: UNAVAILABLE_POST_MESSAGE,
      };
    }
    return to(republicPostHref(postId, commentId));
  }

  if (n.target === undefined && n.type.startsWith("feed:")) {
    const postId = str(n.metadata?.postId);
    if (!postId) return nowhere;
    return to(republicPostHref(postId, str(n.metadata?.commentId)));
  }

  return nowhere;
}

export const UNAVAILABLE_POST_MESSAGE = "This post is no longer available.";
export const REMOVED_FROM_EVENT_MESSAGE =
  "You're no longer on this event's guest list.";
export const UNAVAILABLE_COMMENT_MESSAGE =
  "That comment is no longer available.";
