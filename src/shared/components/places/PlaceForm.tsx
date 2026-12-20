"use client";

import React, { useState } from "react";
import { CascadingLocationFields } from "@/shared/components/ui/CascadingLocationFields";
import { useCreatePlace } from "@/shared/hooks/usePlaces";
import { geocodePlace } from "@/shared/lib/geocoding";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import type { MyPlace } from "@/shared/api/places";

interface PlaceFormProps {
  /** Called with the new Place once it is saved. */
  onCreated?: (place: MyPlace) => void;
  onCancel?: () => void;
}

const inputClass =
  "w-full rounded-xl border border-white/10 bg-black/20 px-4 py-3 text-white outline-none transition-all focus:border-accent";
const labelClass = "mb-1 block text-xs font-bold uppercase text-text-muted";

/**
 * Adds one of your own Places (api#518): a name, a street address, and the
 * province and city from the API's list. The map pin comes from "Use my
 * location", or else from looking the address up. The name is public; the API
 * refuses one that holds the street address (api#840).
 */
export function PlaceForm({ onCreated, onCancel }: PlaceFormProps) {
  const create = useCreatePlace();
  const [name, setName] = useState("");
  const [addressLine, setAddressLine] = useState("");
  const [location, setLocation] = useState({
    country: "Philippines",
    state: "",
    city: "",
  });
  const [countryCode, setCountryCode] = useState<string | undefined>("PH");
  const [coords, setCoords] = useState<{ lat: number; lng: number } | null>(
    null,
  );
  const [notes, setNotes] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [locating, setLocating] = useState(false);

  const ready =
    name.trim() !== "" &&
    addressLine.trim() !== "" &&
    location.city.trim() !== "" &&
    location.state.trim() !== "";

  /** The pin: from "Use my location", else the address, else the city. */
  const findCoordinates = async () => {
    if (coords) return coords;
    const code = countryCode ?? "PH";
    const area = [location.city, location.state].join(", ");
    const hit =
      (await geocodePlace(
        `${addressLine}, ${area}`,
        code,
        "address,poi,locality,place",
      )) ?? (await geocodePlace(area, code, "place,locality"));
    return hit ? { lat: hit.center[1], lng: hit.center[0] } : null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!ready || create.isPending || locating) return;
    setError(null);
    setLocating(true);
    let pin: { lat: number; lng: number } | null = null;
    try {
      pin = await findCoordinates();
    } catch {
      pin = null;
    } finally {
      setLocating(false);
    }
    if (!pin) {
      setError(
        "We couldn't find that address on the map. Check the city, or use your location.",
      );
      return;
    }
    try {
      const place = await create.mutateAsync({
        name: name.trim(),
        addressLine: addressLine.trim(),
        city: location.city,
        state: location.state,
        country: location.country || "Philippines",
        lat: pin.lat,
        lng: pin.lng,
        ...(notes.trim() ? { notes: notes.trim() } : {}),
      });
      onCreated?.(place);
    } catch (err) {
      setError(getApiErrorMessage(err, "Your place couldn't be saved."));
    }
  };

  const busy = create.isPending || locating;

  return (
    <form onSubmit={submit} className="space-y-4" aria-label="Add a place">
      <div>
        <label htmlFor="place-name" className={labelClass}>
          Name
        </label>
        <input
          id="place-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Our garden"
          maxLength={120}
          aria-describedby="place-name-hint"
          className={inputClass}
        />
        <p id="place-name-hint" className="mt-1 text-xs text-text-muted">
          Everyone can see the name, so leave the street address out of it.
        </p>
      </div>
      <div>
        <label htmlFor="place-address" className={labelClass}>
          Street address
        </label>
        <input
          id="place-address"
          value={addressLine}
          onChange={(e) => setAddressLine(e.target.value)}
          placeholder="House number and street"
          maxLength={200}
          className={inputClass}
        />
        <p className="mt-1 text-xs text-text-muted">
          Only people taking part in an event here see the address, until
          shortly after it ends. Everyone else sees the name and city.
        </p>
      </div>
      <CascadingLocationFields
        value={location}
        onChange={(next, meta) => {
          setLocation(next);
          setCountryCode(meta.countryCode);
          // A new area makes an earlier pin wrong.
          setCoords(null);
        }}
        onCoordinates={(lat, lng) => setCoords({ lat, lng })}
        strict
        labelClassName={labelClass}
      />
      <div>
        <label htmlFor="place-notes" className={labelClass}>
          Notes (optional)
        </label>
        <textarea
          id="place-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="Parking, gate code, landmarks…"
          maxLength={1000}
          className={`${inputClass} min-h-[80px]`}
        />
      </div>
      {error && (
        <p className="text-sm text-red-400" role="alert">
          {error}
        </p>
      )}
      <div className="flex gap-3">
        <button
          type="submit"
          disabled={!ready || busy}
          className="rounded-xl bg-accent px-5 py-3 font-bold text-black disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save place"}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded-xl border border-white/10 px-5 py-3 text-white hover:bg-white/5"
          >
            Cancel
          </button>
        )}
      </div>
    </form>
  );
}
