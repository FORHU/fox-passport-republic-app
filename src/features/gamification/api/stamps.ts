import { getUserPassport } from "./passport";

export interface Stamp {
  id: string;
  eventName: string;
  earnedAt: string;
  /** The Venue or Place the stamp was earned at (app#457). */
  placeName: string | null;
  imageUrl: string | null;
}

export async function fetchStamps(userId: string): Promise<Stamp[]> {
  const passport = await getUserPassport(userId);
  if (!passport || !passport.stamps) return [];

  return passport.stamps.map((s) => ({
    id: s.id,
    eventName: s.eventName,
    earnedAt: s.eventDate, // eventDate is the ISO string from the API
    placeName: s.locationName ?? null,
    imageUrl: s.imageUrl,
  }));
}
