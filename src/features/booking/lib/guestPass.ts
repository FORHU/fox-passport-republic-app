/** What the event's page offers the guest who opened it (app#607). */
export type GuestPass =
  "answer" | "going" | "declined" | "checked_in" | "too_late" | null;

interface GuestEntry {
  inviteStatus?: string | null;
  checkedIn?: boolean;
}

interface GuestBooking {
  status: string;
  startAt?: string | null;
  endAt?: string | null;
  event?: { eventStatus?: string | null } | null;
}

export const isBeforeStart = (
  booking: Pick<GuestBooking, "startAt">,
  now = new Date(),
) => !!booking.startAt && new Date(booking.startAt).getTime() > now.getTime();

/**
 * The QR only for a yes to an event that is still on: not once it's cancelled
 * or over, when no door would scan it.
 */
export function guestPass(
  booking: GuestBooking,
  entry: GuestEntry | undefined,
  now = new Date(),
): GuestPass {
  const ended =
    !booking.endAt || new Date(booking.endAt).getTime() <= now.getTime();
  if (
    !entry ||
    ended ||
    !["confirmed", "active"].includes(booking.status) ||
    booking.event?.eventStatus === "cancelled"
  ) {
    return null;
  }
  if (entry.checkedIn) return "checked_in";
  if (entry.inviteStatus === "accepted") return "going";
  if (!isBeforeStart(booking, now))
    return entry.inviteStatus === "declined" ? null : "too_late";
  return entry.inviteStatus === "declined" ? "declined" : "answer";
}
