"use client";

import { initials } from "./GuestList";
import type { BookingGuest } from "@/features/booking/types/booking.types";

/** Under each name: checked in, else their answer (nothing while pending). */
function statusOf(guest: BookingGuest): string | null {
  if (guest.checkedIn) return "Checked in";
  if (guest.inviteStatus === "accepted") return "Coming";
  if (guest.inviteStatus === "declined") return "Not coming";
  return null;
}

/**
 * A booking's guest list as the event's host sees it (mobile#563): the names
 * once the citizen has closed it, read-only. It shows what `GET /bookings/:id`
 * returned and hides nothing itself; the API leaves out emails, and the guests
 * of a list that is still open (api#551).
 */
export function HostGuestList({
  guests,
  count,
  capacity,
  locked,
}: {
  guests: BookingGuest[];
  count: number;
  capacity: number;
  locked: boolean;
}) {
  return (
    <div className="space-y-3">
      <p className="text-[10px] text-white/40 uppercase tracking-wider font-bold">
        {count} of {capacity} {capacity === 1 ? "guest" : "guests"}
      </p>
      {!locked && (
        <p className="text-sm text-text-muted">
          The guest list is still open. You&apos;ll see the names once it is
          closed.
        </p>
      )}
      {guests.length === 0 ? (
        locked && <p className="text-sm text-text-muted">No guests added yet.</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {guests.map((guest, i) => {
            const name = `${guest.firstName} ${guest.lastName}`.trim();
            const status = statusOf(guest);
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
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

export default HostGuestList;
