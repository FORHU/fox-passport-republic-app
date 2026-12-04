import type { SubmitMatchRequest } from "../types/matchRequest";

export interface MatchRequestDraft {
  foxerId: string;
  /** What the chosen style is: a package or a venue. None means own idea. */
  kind: "package" | "venue" | null;
  templateId?: string | null;
  venueId?: string | null;
  placeId?: string | null;
  /** `YYYY-MM-DD`, in the Citizen's time zone. */
  startDate: string;
  endDate?: string | null;
  guests: number;
  note?: string;
}

/**
 * The body of a new match request (app#445): exactly one location, a package,
 * a venue, or one of the Citizen's Places for their own idea. Whole days in
 * the Citizen's time zone. Null when it can't be sent yet: no date, or an
 * own idea without a Place.
 */
export function buildMatchRequest(
  d: MatchRequestDraft,
  now: Date = new Date(),
): SubmitMatchRequest | null {
  if (!d.startDate) return null;
  const note = d.note?.trim();
  // The API takes only a start in the future: a request for today starts at
  // the next full hour rather than at midnight, which has passed.
  const dayStart = new Date(`${d.startDate}T00:00:00`);
  const nextHour = new Date(now);
  nextHour.setMinutes(0, 0, 0);
  nextHour.setHours(nextHour.getHours() + 1);
  const start = dayStart > now ? dayStart : nextHour;
  const common = {
    foxerId: d.foxerId,
    startAt: start.toISOString(),
    endAt: new Date(`${d.endDate || d.startDate}T23:59:59`).toISOString(),
    guestCount: d.guests,
    ...(note ? { note } : {}),
  };
  if (d.kind === "package" && d.templateId) {
    return { ...common, kind: "package", templateId: d.templateId };
  }
  if (d.kind === "venue" && d.venueId) {
    return { ...common, kind: "venue", venueId: d.venueId };
  }
  if (d.kind === null && d.placeId) {
    return { ...common, kind: "own_idea", placeId: d.placeId };
  }
  return null;
}
