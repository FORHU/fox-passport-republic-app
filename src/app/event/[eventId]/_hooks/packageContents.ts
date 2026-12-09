import type { EventTemplateDetail } from "@/features/event/api/event-templates";
import { categoryLabel } from "@/shared/lib/categoryLabel";
import type { InclusionItem } from "../_components/EventInclusions";

/**
 * What a package includes, as the Citizen's event page lists it (app#466):
 * who runs it, where it's held, and every service and piece of gear, each
 * saying what it is and who supplies it. Built only from the package itself;
 * a field the package doesn't have is left out, never filled in.
 */
export function packageContents(
  template: EventTemplateDetail | null | undefined,
): InclusionItem[] {
  if (!template) return [];
  const items: InclusionItem[] = [];

  if (template.owner?.name) {
    items.push({
      name: template.owner.name,
      icon: "badge",
      kind: "Event Foxer",
      desc: "Plans this package and runs the event.",
    });
  }

  for (const v of template.templateVenues ?? []) {
    const venue = v.venue;
    if (!venue) continue;
    items.push({
      name: venue.name ?? "Venue",
      icon: "apartment",
      kind: venue.city ? `Venue · ${venue.city}` : "Venue",
      desc: venue.description ?? "",
      imageUrl: venue.images?.[0]?.url ?? undefined,
      optional: v.isOptional === true,
    });
  }

  // Held at the host's own Place instead of a venue: its name and city only.
  if (template.place?.name) {
    items.push({
      name: template.place.name,
      icon: "home_pin",
      kind: template.place.city
        ? `The host's own place · ${template.place.city}`
        : "The host's own place",
      desc: "",
    });
  }

  for (const s of template.templateServices ?? []) {
    const service = s.service;
    if (!service) continue;
    items.push({
      name: service.name ?? "Service",
      icon: "star",
      kind: service.category
        ? `Service · ${categoryLabel(service.category)}`
        : "Service",
      desc: service.description ?? "",
      imageUrl: service.images?.[0]?.url ?? undefined,
      provider: service.owner?.name ?? undefined,
      optional: s.isOptional === true,
    });
  }

  for (const a of template.templateAssets ?? []) {
    const asset = a.asset;
    if (!asset) continue;
    const what = asset.category ? categoryLabel(asset.category) : "Gear";
    items.push({
      name: asset.name ?? "Gear",
      icon: "category",
      kind: a.quantity && a.quantity > 1 ? `${what} × ${a.quantity}` : what,
      desc: asset.description ?? "",
      imageUrl: asset.images?.[0]?.url ?? undefined,
      provider: asset.owner?.name ?? undefined,
      optional: a.isOptional === true,
    });
  }

  return items;
}
