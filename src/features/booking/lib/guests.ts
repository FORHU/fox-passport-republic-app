import type {
  BookingGuest,
  GuestInput,
} from "@/features/booking/types/booking.types";

// Ported from mobile `lib/shared/guests/guest.dart` (mobile#559), so the two
// clients hold a guest list to the same rules. The API enforces them too
// (api#542); checking here first keeps what was typed on screen with a reason.

const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s.]{2,}$/;

/** The same guest, whether or not the server has given it an id yet. */
export function guestKey(guest: GuestInput | BookingGuest): string {
  return [guest.firstName, guest.lastName, guest.email ?? ""]
    .map((s) => s.trim().toLowerCase())
    .join("|");
}

/**
 * Of `wanted`, the guests `saved` doesn't have yet. Two guests with the same
 * name and no email are two entries, so each saved one covers one of them.
 */
export function guestsNotIn<T extends GuestInput | BookingGuest>(
  saved: Array<GuestInput | BookingGuest>,
  wanted: T[],
): T[] {
  const left = new Map<string, number>();
  for (const g of saved) {
    const key = guestKey(g);
    left.set(key, (left.get(key) ?? 0) + 1);
  }
  return wanted.filter((g) => {
    const key = guestKey(g);
    const n = left.get(key) ?? 0;
    if (n === 0) return true;
    left.set(key, n - 1);
    return false;
  });
}

export type GuestErrors = Partial<Record<keyof GuestInput, string>>;

/**
 * Why `input` can't go on the list, field by field; empty when it can.
 * `takenEmails` are the emails already on it, in any case.
 */
export function validateGuest(
  input: GuestInput,
  takenEmails: Iterable<string>,
): GuestErrors {
  const errors: GuestErrors = {};
  if (!input.firstName.trim()) errors.firstName = "Enter a first name.";
  if (!input.lastName.trim()) errors.lastName = "Enter a last name.";
  const mail = (input.email ?? "").trim().toLowerCase();
  if (mail) {
    const taken = new Set(Array.from(takenEmails, (e) => e.toLowerCase()));
    if (!EMAIL.test(mail))
      errors.email = "Enter a valid email, or leave it empty.";
    else if (taken.has(mail))
      errors.email = "This email is already on the list.";
  }
  return errors;
}

/** The emails on a list, lower-cased, for `validateGuest`. */
export function emailsOf(guests: Array<GuestInput | BookingGuest>): string[] {
  return guests.flatMap((g) => {
    const mail = g.email?.trim().toLowerCase();
    return mail ? [mail] : [];
  });
}

/** A booking's guest list as one viewer may see and change it. */
export interface GuestListState {
  guests: BookingGuest[];
  /** How many guests the list may hold: those booked, minus public spots. */
  capacity: number;
  /** How many are on the list, including those this viewer can't see. */
  count: number;
  /** The list was closed, so nobody can be added or removed. */
  locked: boolean;
  /** The viewer made the booking. */
  isMine: boolean;
  /** Only the citizen who booked adds guests, while the list is open. */
  canEdit: boolean;
  /** Nobody is removed once the event starts: the door works from the list. */
  canRemove: boolean;
  /** Cancelled or over, so the list is only a record now. */
  ended: boolean;
  /** The booking is live and the event hasn't started. */
  open: boolean;
  /** The citizen who booked may close the list, or reopen it (api#551). */
  canLock: boolean;
  /** How many more guests fit. */
  room: number;
}

interface BookingWithGuests {
  userId?: string | null;
  status?: string | null;
  startAt?: string | Date | null;
  guestCount?: number | null;
  attendees?: BookingGuest[] | null;
  attendeeCount?: number | null;
  isGuestListLocked?: boolean | null;
  publicListing?: { openSpots?: number | null } | null;
}

export function guestListState(
  booking: BookingWithGuests,
  userId: string | null | undefined,
  now: Date = new Date(),
): GuestListState {
  const guests = Array.isArray(booking.attendees) ? booking.attendees : [];
  const capacity = Math.max(
    0,
    (booking.guestCount ?? 0) - (booking.publicListing?.openSpots ?? 0),
  );
  const count = booking.attendeeCount ?? guests.length;
  const locked = booking.isGuestListLocked === true;
  const isMine = !!userId && booking.userId === userId;
  // As the API decides it: a pending or confirmed booking whose event is to come.
  const start = booking.startAt ? new Date(booking.startAt).getTime() : NaN;
  const open =
    (booking.status === "pending" || booking.status === "confirmed") &&
    start > now.getTime();
  const ended =
    booking.status === "cancelled" || booking.status === "completed";
  const canEdit = isMine && !locked && !ended;
  return {
    guests,
    capacity,
    count,
    locked,
    isMine,
    canEdit,
    canRemove: canEdit && !(start <= now.getTime()),
    ended,
    open,
    canLock: isMine && open,
    room: Math.max(0, capacity - count),
  };
}
