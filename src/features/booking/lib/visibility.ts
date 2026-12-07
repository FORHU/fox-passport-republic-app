import type {
  BookingVisibilityBody,
  BookingVisibilityResponse,
} from "@/features/booking/types/booking.types";

/**
 * Who can come to a booked event (mobile#561): private, the default, or
 * public with what people would see. What was typed is kept when switching
 * back to private.
 */
export interface EventVisibility {
  isPublic: boolean;
  name: string;
  description: string;
  openSpots: number;
}

export const PRIVATE: EventVisibility = {
  isPublic: false,
  name: "",
  description: "",
  openSpots: 0,
};

/** The API's limits (api#547). */
export const MIN_NAME = 3;
export const MAX_NAME = 100;
export const MAX_DESCRIPTION = 1000;

/** Booked guests not on the guest list: the most spots that can be opened. */
export const roomFor = (guestCount: number, listed: number) =>
  Math.max(0, guestCount - listed);

/** It can be booked like this when `room` places are free. */
export function fits(v: EventVisibility, room: number): boolean {
  if (!v.isPublic) return true;
  return (
    v.name.trim().length >= MIN_NAME &&
    v.name.trim().length <= MAX_NAME &&
    v.description.trim().length > 0 &&
    v.description.trim().length <= MAX_DESCRIPTION &&
    v.openSpots >= 1 &&
    v.openSpots <= room
  );
}

/** Private or public; the first time public, every free place is opened. */
export function pick(
  v: EventVisibility,
  isPublic: boolean,
  room: number,
): EventVisibility {
  return {
    ...v,
    isPublic,
    openSpots: isPublic && v.openSpots === 0 ? room : v.openSpots,
  };
}

/** One spot more or fewer, between 1 and the free places. */
export function step(
  v: EventVisibility,
  delta: number,
  room: number,
): EventVisibility {
  const max = Math.max(1, room);
  return {
    ...v,
    openSpots: Math.min(max, Math.max(1, v.openSpots + delta)),
  };
}

export function toPayload(v: EventVisibility): BookingVisibilityBody {
  return v.isPublic
    ? {
        visibility: "public",
        name: v.name.trim(),
        description: v.description.trim(),
        openSpots: v.openSpots,
      }
    : { visibility: "private" };
}

export function fromResponse(
  data: BookingVisibilityResponse | null | undefined,
): EventVisibility {
  return {
    isPublic: data?.visibility === "public",
    name: data?.name ?? "",
    description: data?.description ?? "",
    openSpots: data?.openSpots ?? 0,
  };
}

/** "Private", or "Public, 3 open spots". */
export function visibilityLabel(v: EventVisibility): string {
  if (!v.isPublic) return "Private";
  return `Public, ${v.openSpots} open ${v.openSpots === 1 ? "spot" : "spots"}`;
}
