"use client";

import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import { needsPin, venueSpot } from "@/features/event/lib/newPin";

/** Asks for a public map pin after the package left a private Place. */
export function NewPinPrompt() {
  const store = useEventBuilderStore();
  if (!store.pinCleared || store.placeId) return null;
  if (!needsPin(store)) {
    return (
      <p role="status" className="text-sm text-white/60">
        New map pin chosen. Everyone can see it once the package is public.
      </p>
    );
  }
  const venue = venueSpot(store.baseItems);
  return (
    <div
      role="group"
      aria-labelledby="new-pin-title"
      className="rounded-xl border border-accent/40 bg-surface p-4"
    >
      <p id="new-pin-title" className="text-sm font-semibold text-white">
        Choose a new map pin
      </p>
      <p className="mt-1 text-sm text-white/60">
        We removed the old pin to keep your private place private. Everyone can
        see the new one.{" "}
        {venue
          ? "Use the venue's location, or tap Use my location."
          : "Add a venue to use its location, or tap Use my location."}
      </p>
      {venue && (
        <button
          type="button"
          onClick={() => store.choosePin(venue.lat, venue.lng)}
          className="mt-3 min-h-11 rounded-lg bg-accent px-4 text-sm font-semibold text-black"
        >
          Use {venue.name}&apos;s location
        </button>
      )}
    </div>
  );
}
