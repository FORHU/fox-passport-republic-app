/**
 * The days a booking covers, as people say them. A package is stored as ending
 * at midnight after its last day, so the date of its end is a day late.
 * Everything here is in the reader's own time zone, like the pages it serves.
 */

/** Local `YYYY-MM-DD`: the value of a date input, and a key for a day. */
export function dayKey(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function isMidnight(d: Date): boolean {
  return d.getHours() + d.getMinutes() + d.getSeconds() === 0;
}

/**
 * A moment in the last day a booking covers. An end at midnight belongs to the
 * day before it; one at 02:00 is really on its own date.
 */
export function lastDayOf(
  startAt: string | Date,
  endAt: string | Date | null | undefined,
): Date {
  const start = new Date(startAt);
  const end = endAt ? new Date(endAt) : start;
  return end > start && isMidnight(end) ? new Date(end.getTime() - 1) : end;
}

/**
 * `at`, moved by as many days as `toDay` is from `fromDay` (both
 * `YYYY-MM-DD`), at the same time of day.
 */
export function moveByDays(
  at: string | Date,
  fromDay: string,
  toDay: string,
): Date {
  const days = Math.round((Date.parse(toDay) - Date.parse(fromDay)) / 86400000);
  const moved = new Date(at);
  moved.setDate(moved.getDate() + days);
  return moved;
}
