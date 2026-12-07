"use client";

import { useQueryClient } from "@tanstack/react-query";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { useUnsavedGuestsStore } from "@/features/booking/store/useUnsavedGuestsStore";
import { bookingDetailKey } from "@/features/booking/hooks/useBookingGuests";

/**
 * Says that the guests picked while booking are being saved, or couldn't be,
 * with a way to try again. Nothing once the server has them.
 */
export function UnsavedGuestsNotice({ bookingId }: { bookingId: string }) {
  const entry = useUnsavedGuestsStore((s) => s.entries[bookingId]);
  const retry = useUnsavedGuestsStore((s) => s.retry);
  const qc = useQueryClient();
  if (!entry) return null;

  if (entry.saving) {
    return <InlineAlert tone="info">Saving your guest list…</InlineAlert>;
  }

  const n = entry.guests.length;
  return (
    <InlineAlert
      tone="warning"
      title={`${n} ${n === 1 ? "guest" : "guests"} not saved`}
    >
      <p>
        {entry.message ||
          "Your booking is safe, but the guest list didn't save."}
      </p>
      <button
        type="button"
        onClick={async () => {
          if (await retry(bookingId)) {
            await qc.invalidateQueries({
              queryKey: bookingDetailKey(bookingId),
            });
          }
        }}
        className="mt-2 rounded-lg border border-current px-3 py-1 text-xs font-bold"
      >
        Retry
      </button>
    </InlineAlert>
  );
}

export default UnsavedGuestsNotice;
