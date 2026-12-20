"use client";

import React, { useState } from "react";
import { PlaceForm } from "./PlaceForm";
import { PlacesLoadError } from "./PlacesLoadError";
import { useMyPlaces } from "@/shared/hooks/usePlaces";

interface PlaceChooserProps {
  value: string | null;
  onChange: (placeId: string) => void;
  /** The choice's accessible name. */
  label?: string;
}

/**
 * One of your own Places (api#518), for an own-idea request or a package
 * held at a Place (api#520). Archived Places can't hold an event, so they
 * aren't offered. A new Place can be added right here and is chosen at once.
 */
export function PlaceChooser({
  value,
  onChange,
  label = "Where it happens",
}: PlaceChooserProps) {
  const { data, isLoading, isError, isFetching, refetch } = useMyPlaces();
  const places = (data ?? []).filter((p) => !p.archived);
  const [adding, setAdding] = useState(false);

  const form = (
    <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
      <PlaceForm
        onCreated={(place) => {
          setAdding(false);
          onChange(place.id);
        }}
        onCancel={() => setAdding(false)}
      />
    </div>
  );
  const addButton = (
    <button
      type="button"
      onClick={() => setAdding(true)}
      className="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-bold text-white hover:bg-white/5"
    >
      + Add a place
    </button>
  );

  if (isLoading) {
    return (
      <p className="text-sm text-text-muted" role="status">
        Loading your places…
      </p>
    );
  }
  if (isError) {
    return (
      <PlacesLoadError retrying={isFetching} onRetry={() => void refetch()} />
    );
  }
  if (adding) return form;
  if (places.length === 0) {
    return (
      <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm text-text-muted">
        <p className="font-bold text-white">You have no places yet.</p>
        <p>
          Your own idea happens at one of your places, like your home or a
          garden.
        </p>
        {addButton}
      </div>
    );
  }

  return (
    <div className="space-y-3">
      <div
        role="radiogroup"
        aria-label={label}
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
      {addButton}
    </div>
  );
}
