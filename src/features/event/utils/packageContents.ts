import type { EventTemplateDetail } from "@/features/event/api/event-templates";
import type { TemplateLineAnswer } from "@/shared/api/event-templates";
import { categoryLabel } from "@/shared/lib/categoryLabel";
import { lineAnswer } from "@/shared/lib/packageStanding";
import type { InclusionItem } from "@/features/event/components/EventInclusions";

/**
 * What a package includes, as the Citizen's event page and the builder both
 * list it (app#466, app#469, app#527): who runs it, where it's held, and
 * every saved or selected line, each saying what it is, who supplies it and
 * whether that Supplier has agreed. Built only from the package; a field the
 * package doesn't have is left out, never filled in.
 *
 * A line's status follows `lineAnswer`, the rule the Event Foxer's status page
 * uses:
 * - agreed: the item and its provider, as booked;
 * - waiting (or an answer this app doesn't know): the item and provider,
 *   marked "Awaiting confirmation";
 * - no Supplier yet, or the Supplier declined or let it expire: the provider
 *   is hidden but the line stays, as what's needed, marked "Provider to be
 *   confirmed". A replacement on the same line shows by its own answer.
 */

type Item = {
  name?: string | null;
  category?: string | null;
  description?: string | null;
  images?: { url: string }[] | null;
  owner?: { name: string | null } | null;
};

type Line = TemplateLineAnswer & { quantity?: number };

/** The open-line description for [line], or null when it has none. */
const needed = (line: Line) => line.description?.trim() || null;

/** A line still held by its Supplier: agreed, or waiting for their answer. */
const held = (line: Line) => {
  if (line.supplierWithdrawnAt) return false;
  const answer = lineAnswer(line);
  return answer !== "declined" && answer !== "expired";
};

function lineItem(
  line: Line,
  item: Item | null | undefined,
  what: { icon: string; kind: string; fallback: string; withProvider: boolean },
): InclusionItem {
  const answer = lineAnswer(line);
  const optional = line.isOptional === true;
  if (!item || !held(line)) {
    return {
      name: needed(line) ?? what.fallback,
      icon: what.icon,
      kind: what.kind,
      desc: "",
      optional,
      status: "toConfirm",
    };
  }
  return {
    name: item.name ?? what.fallback,
    icon: what.icon,
    kind: what.kind,
    desc: item.description ?? "",
    imageUrl: item.images?.[0]?.url ?? undefined,
    provider: what.withProvider ? (item.owner?.name ?? undefined) : undefined,
    optional,
    status: answer === "accepted" ? "confirmed" : "awaiting",
  };
}

/**
 * The venue the event is shown at (header, map, share image): the first venue
 * line still held by its Supplier, never one that declined or expired.
 */
export function heldVenue(
  template: EventTemplateDetail | null | undefined,
):
  | NonNullable<EventTemplateDetail["templateVenues"]>[number]["venue"]
  | undefined {
  return (template?.templateVenues ?? []).find((v) => v.venue && held(v))
    ?.venue;
}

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
    if (v.supplierWithdrawnAt) continue;
    const venue = v.venue as (Item & { city?: string | null }) | null;
    const shown = venue && held(v);
    items.push(
      lineItem(v, venue, {
        icon: "apartment",
        kind: shown && venue.city ? `Venue · ${venue.city}` : "Venue",
        fallback: "A venue",
        withProvider: false,
      }),
    );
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
    if (s.supplierWithdrawnAt) continue;
    const service = s.service as Item | null;
    items.push(
      lineItem(s, service, {
        icon: "star",
        kind: service?.category
          ? `Service · ${categoryLabel(service.category)}`
          : "Service",
        fallback: "A service",
        withProvider: true,
      }),
    );
  }

  for (const a of template.templateAssets ?? []) {
    if (a.supplierWithdrawnAt) continue;
    const asset = a.asset as Item | null;
    const what = asset?.category ? categoryLabel(asset.category) : "Gear";
    items.push(
      lineItem(a, asset, {
        icon: "category",
        kind: a.quantity && a.quantity > 1 ? `${what} × ${a.quantity}` : what,
        fallback: "Gear",
        withProvider: true,
      }),
    );
  }

  return items;
}
