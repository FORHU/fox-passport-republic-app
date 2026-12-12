import type { EventTemplateDetail } from "@/features/event/api/event-templates";
import {
  isVenueItem,
  TALENT_ICONS,
  type ResourceItem,
} from "@/features/event/data/eventBuilderData";
import type { InclusionItem } from "@/features/event/components/EventInclusions";
import { packageContents } from "@/features/event/utils/packageContents";

export interface BuilderPlaceSummary {
  id: string;
  name: string;
  city?: string | null;
}

export interface BuilderContentsInput {
  ownerName?: string | null;
  baseItems: ResourceItem[];
  place?: BuilderPlaceSummary | null;
}

/**
 * Whether a builder item is saved as a gear line (`/event-templates/:id/assets`).
 * Mirrors the save rule in `useEventBuilder`: Talent and service items come
 * from `/service` and are saved as service lines.
 */
export function isAssetLine(item: ResourceItem): boolean {
  if (item.resourceType === "asset") return true;
  if (item.resourceType) return false;
  return (
    TALENT_ICONS.includes(item.icon) ||
    item.icon === "speaker" ||
    item.icon === "inventory_2"
  );
}

const images = (item: ResourceItem) =>
  item.imageUrl ? [{ url: item.imageUrl }] : [];

const resource = (item: ResourceItem) => ({
  id: item.id,
  name: item.name,
  category: item.category ?? null,
  description: item.desc || null,
  images: images(item),
  owner: item.providerName ? { name: item.providerName } : null,
});

/**
 * What the package being built contains, as the Citizen will see it
 * (app#469). The builder's selections are shaped like a saved package and
 * passed to `packageContents`, the same mapping and status rule as the
 * Citizen's event page (app#527), so the two can't drift apart.
 *
 * Nothing is saved yet, so a line's status is what saving will do: the host's
 * own or a partner's venue, and every gear or service listing, joins at once
 * (`newLineRequest` on the API); any other venue is asked and shows as
 * "Awaiting confirmation" (api#459).
 */
export function builderPackageContents({
  ownerName,
  baseItems,
  place,
}: BuilderContentsInput): InclusionItem[] {
  const templateVenues: unknown[] = [];
  const templateServices: unknown[] = [];
  const templateAssets: unknown[] = [];

  for (const item of baseItems) {
    if (isVenueItem(item)) {
      const asked =
        Boolean(item.affiliationStatus) &&
        item.affiliationStatus !== "approved";
      templateVenues.push({
        id: item.id,
        venueId: item.id,
        isOptional: false,
        matched: true,
        matchRequestStatus: asked ? "pending" : "accepted",
        venue: {
          id: item.id,
          name: item.name,
          city: item.city ?? null,
          description: item.desc || null,
          images: images(item),
        },
      });
    } else if (isAssetLine(item)) {
      templateAssets.push({
        id: item.id,
        assetId: item.id,
        quantity: 1,
        isOptional: item.isOptional === true,
        matched: true,
        matchRequestStatus: "accepted",
        asset: resource(item),
      });
    } else {
      templateServices.push({
        id: item.id,
        serviceId: item.id,
        isOptional: item.isOptional === true,
        matched: true,
        matchRequestStatus: "accepted",
        service: resource(item),
      });
    }
  }

  const draft = {
    id: "builder-draft",
    owner: ownerName?.trim() ? { name: ownerName.trim() } : null,
    // A package is at a venue or a Place, never both (api#520).
    place:
      place && templateVenues.length === 0
        ? { id: place.id, name: place.name, city: place.city ?? null }
        : null,
    templateVenues,
    templateServices,
    templateAssets,
  } as unknown as EventTemplateDetail;

  return packageContents(draft);
}
