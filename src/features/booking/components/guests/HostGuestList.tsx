"use client";

import { initials } from "./GuestList";
import type { BookingGuest } from "@/features/booking/types/booking.types";

/** Under each name: checked in, else their answer (nothing while pending). */
function statusOf(guest: BookingGuest): string | null {
  if (guest.checkedIn) return "Checked in";
  return answerOf(guest);
}

function answerOf(guest: BookingGuest): string | null {
  if (guest.inviteStatus === "accepted") return "Coming";
  if (guest.inviteStatus === "declined") return "Not coming";
  return null;
}

/**
 * A booking's guest list as the event's host sees it (mobile#563): the names
 * once the citizen has closed it, read-only. It shows what `GET /bookings/:id`
 * returned and hides nothing itself; the API leaves out emails, and the guests
 * of a list that is still open (api#551).
 *
 * `door` is the door team's view at check-in: each guest's answer and, apart
 * from it, whether they are checked in. Rows stay read-only there too: a guest
 * is checked in with their own code, never by tapping their name.
 */
export function HostGuestList({
  guests,
  count,
  capacity,
  locked,
  door = false,
  ownOnly = false,
}: {
  guests: BookingGuest[];
  count: number;
  capacity: number;
  locked: boolean;
  door?: boolean;
  /** The viewer is an invited guest, so the API sent only their own entry. */
  ownOnly?: boolean;
}) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] text-white/40 uppercase tracking-wider font-bold">
        {count} of {capacity} {capacity === 1 ? "guest" : "guests"}
      </p>
      {ownOnly && (
        <p className="text-sm text-text-muted">
          You&apos;re on this guest list. The other names stay private.
        </p>
      )}
      {!ownOnly && !locked && (
        <p className="text-sm text-text-muted">
          {door
            ? "Nothing to show yet. The guest list is still open, so the names aren't final."
            : "The guest list is still open. You'll see the names once it is closed."}
        </p>
      )}
      {guests.length === 0 ? (
        locked && (
          <p className="text-sm text-text-muted">No guests added yet.</p>
        )
      ) : (
        <ul className="divide-y divide-white/5">
          {guests.map((guest, i) => {
            const name = `${guest.firstName} ${guest.lastName}`.trim();
            const status = door
              ? (answerOf(guest) ?? "No answer")
              : statusOf(guest);
            return (
              <li
                key={guest.id || `${i}-${name}`}
                className="flex items-center gap-3 py-2.5"
              >
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-bold text-accent"
                >
                  {initials(guest)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {name}
                  </p>
                  {status && (
                    <p className="truncate text-xs text-text-muted">{status}</p>
                  )}
                </div>
                {door && (
                  <span
                    className={
                      guest.checkedIn
                        ? "shrink-0 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-bold text-emerald-400"
                        : "shrink-0 rounded-full border border-white/10 px-2.5 py-1 text-[11px] font-bold text-white/50"
                    }
                  >
                    {guest.checkedIn ? "Checked in" : "Not checked in"}
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default HostGuestList;
