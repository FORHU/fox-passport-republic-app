"use client";

import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { useBookingVisibility } from "@/features/booking/hooks/useBookingVisibility";
import { visibilityLabel } from "@/features/booking/lib/visibility";

/**
 * Who can come to the booked event, for the citizen who booked it
 * (mobile#561). A public event waits for the venue owner to agree before it is
 * paid (api#578); changing the choice belongs to the agreement page.
 */
export function BookingVisibilityCard({
  bookingId,
  status,
}: {
  bookingId: string;
  status?: string | null;
}) {
  const { data, isPending, isError } = useBookingVisibility(bookingId);
  if (isPending || isError || !data) return null;

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-8 mt-6">
      <div className="flex items-center gap-2 mb-4">
        <span aria-hidden className="material-symbols-outlined text-accent">
          {data.isPublic ? "public" : "lock"}
        </span>
        <h2 className="text-xl font-display font-bold text-white">
          Who can come
        </h2>
      </div>
      <p className="text-base font-bold text-white">{visibilityLabel(data)}</p>
      {data.isPublic ? (
        <div className="mt-3 space-y-1">
          <p className="text-sm font-bold text-white">{data.name}</p>
          <p className="text-sm text-text-muted whitespace-pre-line wrap-break-word">
            {data.description}
          </p>
          {status === "pending" && (
            <InlineAlert tone="info" className="mt-4">
              The venue owner is asked to agree to a public event. It can be
              paid once they do.
            </InlineAlert>
          )}
        </div>
      ) : (
        <p className="mt-1 text-sm text-text-muted">
          Only the people you add can see it.
        </p>
      )}
    </div>
  );
}

export default BookingVisibilityCard;
