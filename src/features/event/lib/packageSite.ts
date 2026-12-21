import api from "@/shared/lib/axios";
import { listMyPlaces } from "@/shared/api/places";
import type { ResourceItem } from "@/features/event/data/eventBuilderData";
import { isVenueItem } from "@/features/event/data/eventBuilderData";

/** Where the editor says a package is held: a venue or a Place, never both. */
export interface ChosenSite {
  placeId: string | null;
  baseItems: ResourceItem[];
}

type VenueLine = { venueId?: string | null; agreedPrice?: unknown };

/** The location couldn't be changed. */
export class SiteNotChanged extends Error {
  /** `kept`: the package is still held where it was. */
  constructor(
    message: string,
    readonly kept = true,
  ) {
    super(message);
  }
}

/** Puts the old location back after a refusal, and says whether it worked. */
async function refused(error: unknown, undo: () => Promise<unknown>) {
  const reason = reasonFrom(error);
  try {
    await undo();
    return new SiteNotChanged(reason);
  } catch {
    return new SiteNotChanged(reason, false);
  }
}

const reasonFrom = (error: unknown) =>
  (error as { response?: { data?: { message?: string } } })?.response?.data
    ?.message ?? "The location couldn't be changed.";

const attachVenue = (templateId: string, venueId: string, price: unknown) =>
  api.post(`/event-templates/${templateId}/venues`, {
    venueId,
    agreedPrice: Number(price ?? 0),
    // A venue is never optional (api#477).
    isOptional: false,
  });

/**
 * Moves a saved package to where the editor says it's held (app#609). The API
 * takes a package off one location before it accepts the other (api#520), so
 * when the second step is refused the first is undone and `SiteNotChanged`
 * says why: the package never ends up with no location by accident.
 */
export async function savePackageSite(templateId: string, site: ChosenSite) {
  const venue = site.placeId ? undefined : site.baseItems.find(isVenueItem);
  const res = await api.get(`/event-templates/${templateId}`);
  const current = res.data?.template ?? res.data;
  const placeNow: string | null =
    current?.placeId ?? current?.place?.id ?? null;
  const venuesNow: VenueLine[] = (current?.templateVenues ?? []).filter(
    (line: VenueLine) => line?.venueId,
  );
  const base = `/event-templates/${templateId}`;

  if (site.placeId) {
    if (site.placeId === placeNow) return;
    // Ask before taking anything out: an archived Place holds no event.
    const usable = (await listMyPlaces()).some(
      (p) => p.id === site.placeId && !p.archived,
    );
    if (!usable) {
      throw new SiteNotChanged(
        "That place can't be used any more. Choose another one.",
      );
    }
    const removed: VenueLine[] = [];
    try {
      for (const line of venuesNow) {
        await api.delete(`${base}/venues/${line.venueId}`);
        removed.push(line);
      }
      await api.put(`${base}/place`, { placeId: site.placeId });
    } catch (error) {
      throw await refused(error, async () => {
        for (const line of removed) {
          await attachVenue(templateId, line.venueId!, line.agreedPrice);
        }
      });
    }
    return;
  }

  if (venue) {
    // Already there: nothing moves, and nothing else is touched.
    if (venuesNow.some((line) => line.venueId === venue.id)) return;
    if (placeNow) await api.delete(`${base}/place`);
    try {
      await attachVenue(templateId, venue.id, venue.agreedPrice ?? venue.cost);
    } catch (error) {
      throw await refused(error, async () => {
        if (placeNow) await api.put(`${base}/place`, { placeId: placeNow });
      });
    }
    // The new venue is in: the one it replaces can go.
    for (const line of venuesNow) {
      await api.delete(`${base}/venues/${line.venueId}`);
    }
    return;
  }

  // Taken off its Place with no venue chosen yet: a draft without a location.
  if (placeNow) await api.delete(`${base}/place`);
}
