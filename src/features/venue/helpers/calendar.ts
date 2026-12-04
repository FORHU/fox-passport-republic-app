/** Month and weekday names for the venue calendars (create and edit). */
export const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];
export const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];

/** `YYYY-MM-DD` of a local calendar day; `month` is 0-based. */
export function toDateStr(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

/** `YYYY-MM-DD` of today, local time. */
export function todayStr(now: Date = new Date()) {
  return toDateStr(now.getFullYear(), now.getMonth(), now.getDate());
}

/**
 * One month's grid, Sunday first: `null` for the blanks before the 1st, then
 * each day of the month.
 */
export function monthCells(year: number, month: number): (number | null)[] {
  const offset = new Date(year, month, 1).getDay();
  const dim = new Date(year, month + 1, 0).getDate();
  const cells: (number | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(d);
  return cells;
}
