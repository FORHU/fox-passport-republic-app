"use client";

import { PlaceChooser } from "@/shared/components/places/PlaceChooser";
import { useMyPlaces } from "@/shared/hooks/usePlaces";

interface PackagePlaceSectionProps {
  placeId: string | null;
  onSelect: (placeId: string | null) => void;
}

/**
 * Holds a package at one of the host's own Places instead of a venue (api#520,
 * app#444), when creating one and when editing one (app#609). Choosing a Place
 * takes the venue out.
 */
export function PackagePlaceSection({
  placeId,
  onSelect,
}: PackagePlaceSectionProps) {
  const { data } = useMyPlaces(Boolean(placeId));
  // The chooser leaves archived Places out, so say when this one is archived.
  const archived = data?.find((p) => p.id === placeId && p.archived);
  return (
    <section
      aria-labelledby="package-place-heading"
      className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5"
    >
      <div className="flex items-center justify-between gap-3">
        <h2
          id="package-place-heading"
          className="font-display text-lg font-bold text-white"
        >
          Or at one of your places
        </h2>
        {placeId && (
          <button
            type="button"
            onClick={() => onSelect(null)}
            className="min-h-11 text-sm text-text-muted underline hover:text-white"
          >
            Use a venue instead
          </button>
        )}
      </div>
      <p className="text-sm text-text-muted">
        Hold this event at your own place, like your home or a garden, instead
        of a venue. Guests see its name and city; the address stays private.
      </p>
      {archived && (
        <p role="status" className="break-words text-sm text-white">
          This package is at {archived.name}, which you removed from your
          places. Choose another place or a venue.
        </p>
      )}
      <PlaceChooser
        value={placeId}
        onChange={onSelect}
        label="Your place for this event"
      />
    </section>
  );
}
