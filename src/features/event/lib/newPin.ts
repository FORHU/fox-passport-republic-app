import api from "@/shared/lib/axios";
import type { ResourceItem } from "@/features/event/data/eventBuilderData";
import { VENUE_ICONS } from "@/features/event/data/eventBuilderData";

/**
 * A package that leaves a private Place loses its map pin, so the Place's spot
 * never reaches the public map. It gets one again only when the host chooses
 * it (api#840).
 */
export interface PinState {
  placeId: string | null;
  lat: number | null;
  lng: number | null;
  /** It was at a private Place: the pin held before is not used again. */
  pinCleared: boolean;
  /** The host chose `lat` and `lng` since then. */
  pinChosen: boolean;
}

export const needsPin = (s: PinState) =>
  s.pinCleared && !s.pinChosen && !s.placeId;

/** The package's venue, when its own public listing has a spot to use. */
export function venueSpot(items: ResourceItem[]) {
  const venue = items.find(
    (i) => i.resourceType === "venue" || VENUE_ICONS.includes(i.icon),
  );
  return venue?.lat != null && venue.lng != null
    ? { name: venue.name, lat: venue.lat, lng: venue.lng }
    : null;
}

/**
 * Saves the pin the host chose, once the package is off its Place: the API
 * ignores one sent earlier. Only when the API asks for it, so one that doesn't
 * know `confirmPin` yet is never sent it.
 */
export async function saveChosenPin(templateId: string, s: PinState) {
  if (s.placeId || !s.pinChosen || s.lat == null || s.lng == null) return;
  const res = await api.get(`/event-templates/${templateId}`);
  const template = res.data?.template ?? res.data;
  if (!template?.needsNewPin) return;
  await api.put(`/event-templates/${templateId}`, {
    lat: s.lat,
    lng: s.lng,
    confirmPin: true,
  });
}
