"use client";

import { HostGuestList } from "./HostGuestList";
import { guestListState } from "@/features/booking/lib/guests";
import { useBookingDetail } from "@/features/booking/hooks/useBookingGuests";

/**
 * The guest list of a booking on the host's event, fetched as the API gives
 * it to the host. Composed into the host's event pages by the app layer.
 */
export function HostBookingGuests({ bookingId }: { bookingId: string }) {
  const booking = useBookingDetail(bookingId);

  if (booking.isPending) {
    return <p className="text-sm text-text-muted">Loading the guest list…</p>;
  }
  if (booking.isError || !booking.data) {
    return (
      <div className="flex items-center gap-3 text-sm text-text-muted">
        <span>We couldn&apos;t load the guest list.</span>
        <button
          type="button"
          onClick={() => void booking.refetch()}
          className="font-bold text-white underline-offset-2 hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }

  // No userId: whatever the API returned is shown as the host's view.
  const list = guestListState(booking.data, null);
  return (
    <HostGuestList
      guests={list.guests}
      count={list.count}
      capacity={list.capacity}
      locked={list.locked}
    />
  );
}

export default HostBookingGuests;
