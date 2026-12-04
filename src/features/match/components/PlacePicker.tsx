"use client";

import React from "react";
import { useMyPlaces } from "../hooks/useMatchRequests";

interface PlacePickerProps {
  value: string | null;
  onChange: (placeId: string) => void;
}

/**
 * Where an own-idea event happens: one of the Citizen's own Places (api#518).
 * Archived Places can't hold an event, so they aren't offered. Places are
 * added in the mobile app until the web has its own page (app#444).
 */
export function PlacePicker({ value, onChange }: PlacePickerProps) {
  const { data, isLoading, isError } = useMyPlaces();
  const places = (data ?? []).filter((p) => !p.archived);

  if (isLoading) {
    return (
      <p className="text-sm text-text-muted" role="status">
        Loading your places…
      </p>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-red-400" role="alert">
        Your places couldn&apos;t be loaded. Please try again.
      </p>
    );
  }
  if (places.length === 0) {
    return (
      <div className="rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-text-muted">
        <p className="font-bold text-white">You have no places yet.</p>
        <p className="mt-1">
          Your own idea happens at one of your places, like your home or a
          garden. Add a place in the FoxPassport app, then come back here.
        </p>
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label="Where it happens"
      className="grid gap-3 sm:grid-cols-2"
    >
      {places.map((p) => {
        const selected = p.id === value;
        return (
          <button
            key={p.id}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(p.id)}
            className={`rounded-2xl border p-4 text-left transition-colors ${
              selected
                ? "border-accent bg-accent/10"
                : "border-white/10 bg-white/5 hover:border-white/20"
            }`}
          >
            <span className="block font-bold text-white">{p.name}</span>
            <span className="block text-xs text-text-muted">
              {[p.city, p.state].filter(Boolean).join(", ")}
            </span>
          </button>
        );
      })}
    </div>
  );
}
