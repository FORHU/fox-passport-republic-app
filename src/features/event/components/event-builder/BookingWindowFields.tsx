"use client";

import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import {
  bookingWindowProblem,
  fromDateTimeLocal,
  toDateTimeLocal,
} from "@/features/event/utils/bookingWindow";

const LABEL =
  "text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block";
const FIELD =
  "w-full bg-white/5 px-4 py-3 rounded-xl border border-white/5 focus:border-accent/30 text-sm text-white focus:ring-0 [color-scheme:dark]";

/**
 * When the package opens for booking (api#675, app#538): Citizens with a
 * verified ID from the priority date, everyone from the public date. Both
 * optional; with neither, the package books as soon as it's published.
 * Entered in the Event Foxer's own time zone, saved in UTC. The API checks
 * the pair again on save (`BOOKING_WINDOW_INVALID`).
 */
export function BookingWindowFields() {
  const priorityOpenAt = useEventBuilderStore((s) => s.priorityOpenAt);
  const publicOpenAt = useEventBuilderStore((s) => s.publicOpenAt);
  const setBookingWindow = useEventBuilderStore((s) => s.setBookingWindow);
  const problem = bookingWindowProblem({ priorityOpenAt, publicOpenAt });

  return (
    <fieldset className="min-w-0">
      <legend className="text-xs text-text-muted mb-3">
        Booking opens (optional). Citizens with a verified ID can book from the
        priority date; everyone from the public date. Leave both empty to open
        booking as soon as the package is published.
      </legend>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="min-w-0">
          <label htmlFor="priority-open-at" className={LABEL}>
            Priority opening (verified Citizens)
          </label>
          <input
            id="priority-open-at"
            type="datetime-local"
            value={toDateTimeLocal(priorityOpenAt)}
            onChange={(e) =>
              setBookingWindow({
                priorityOpenAt: fromDateTimeLocal(e.target.value),
              })
            }
            aria-invalid={!!problem}
            aria-describedby={problem ? "booking-window-problem" : undefined}
            className={FIELD}
          />
        </div>
        <div className="min-w-0">
          <label htmlFor="public-open-at" className={LABEL}>
            Public opening
          </label>
          <input
            id="public-open-at"
            type="datetime-local"
            value={toDateTimeLocal(publicOpenAt)}
            onChange={(e) =>
              setBookingWindow({
                publicOpenAt: fromDateTimeLocal(e.target.value),
              })
            }
            aria-invalid={!!problem}
            aria-describedby={problem ? "booking-window-problem" : undefined}
            className={FIELD}
          />
        </div>
      </div>
      {problem && (
        <p
          id="booking-window-problem"
          role="alert"
          className="mt-1.5 text-[10px] text-red-400"
        >
          {problem}
        </p>
      )}
    </fieldset>
  );
}
