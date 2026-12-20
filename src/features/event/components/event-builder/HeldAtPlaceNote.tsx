"use client";

import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import { useMyPlaces } from "@/shared/hooks/usePlaces";

/**
 * While editing a package held at the owner's own Place: says which one, since
 * the editor only shows venues (app#605). Adding a venue takes the Place out.
 */
export function HeldAtPlaceNote() {
  const placeId = useEventBuilderStore((s) => s.placeId);
  const { data } = useMyPlaces(Boolean(placeId));
  if (!placeId) return null;
  const place = data?.find((p) => p.id === placeId);
  const name = place
    ? [place.name, place.city].filter(Boolean).join(" · ")
    : "One of your places";
  return (
    <section
      aria-label="Where this package is held"
      className="rounded-2xl border border-white/10 bg-white/5 p-5"
    >
      <p className="text-xs uppercase tracking-wider text-text-muted">
        Held at your own place
      </p>
      <p className="mt-1 break-words font-bold text-white">{name}</p>
      <p className="mt-2 text-sm text-text-muted">
        Everyone sees its name and city; the address stays private. To hold this
        package at a venue instead, add the venue.
      </p>
    </section>
  );
}
