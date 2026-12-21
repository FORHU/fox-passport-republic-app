/**
 * The dates of a "Request a Change" form. A booking keeps its own time of day
 * on its new dates: read and sent in UTC, one starting at midnight in Manila
 * opened a day early and moved to 08:00 (app#618).
 */

const two = (n: number) => String(n).padStart(2, "0");

/** The day of [iso] where the person is, as a date input holds it. */
export function toDateInput(iso: string): string {
  const d = new Date(iso);
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** [iso]'s time of day, on [day] ("YYYY-MM-DD"). */
export function onDay(day: string, iso: string): string {
  const [year, month, date] = day.split("-").map(Number);
  const d = new Date(iso);
  d.setFullYear(year, month - 1, date);
  return d.toISOString();
}

/**
 * The start and end to send for the picked days; each only when it moved.
 * [endDay] is null when the form asks for one date (a service): the end then
 * moves with the start, so the booking keeps its length.
 */
export function changedDates(
  booked: { start: string; end: string | null },
  startDay: string,
  endDay: string | null,
): { proposedStartDate?: string; proposedEndDate?: string } {
  const moved = startDay !== toDateInput(booked.start);
  const start = onDay(startDay, booked.start);
  const out: { proposedStartDate?: string; proposedEndDate?: string } = {};
  if (moved) out.proposedStartDate = start;
  if (!booked.end) return out;

  if (endDay === null) {
    if (moved) {
      const length =
        new Date(booked.end).getTime() - new Date(booked.start).getTime();
      out.proposedEndDate = new Date(
        new Date(start).getTime() + length,
      ).toISOString();
    }
  } else if (endDay !== toDateInput(booked.end)) {
    out.proposedEndDate = onDay(endDay, booked.end);
  }
  return out;
}
