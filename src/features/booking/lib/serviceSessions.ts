/** One stretch of time a service booking reserves (api#857). */
export interface ServiceSession {
  startAt: string;
  endAt: string;
}

/** The most sessions one booking holds; the API refuses more. */
export const MAX_SERVICE_SESSIONS = 14;

const HOUR_MS = 3_600_000;

/**
 * One session for each chosen day, from its call time for `hours` hours, in
 * time order. Days are `YYYY-MM-DD` in the person's own time zone, as the
 * calendar picks them; the times sent are UTC.
 */
export function sessionsFor(
  days: readonly string[],
  callTime: string,
  hours: number,
): ServiceSession[] {
  return [...days].sort().map((day) => {
    const start = new Date(`${day}T${callTime}:00`);
    return {
      startAt: start.toISOString(),
      endAt: new Date(start.getTime() + hours * HOUR_MS).toISOString(),
    };
  });
}

/** Why these sessions can't be booked together, or null. */
export function sessionsProblem(
  sessions: readonly ServiceSession[],
): string | null {
  if (sessions.length > MAX_SERVICE_SESSIONS) {
    return `A booking can hold up to ${MAX_SERVICE_SESSIONS} sessions. Book the rest separately.`;
  }
  const overlaps = sessions.some(
    (s, i) =>
      i > 0 && Date.parse(s.startAt) < Date.parse(sessions[i - 1].endAt),
  );
  return overlaps
    ? "These sessions overlap: each runs into the next day's call time. Choose fewer hours or days further apart."
    : null;
}
