"use client";

import React, { useState } from "react";
import { useMyPlaces } from "@/shared/hooks/usePlaces";
import { PlaceForm } from "./PlaceForm";

/**
 * Your own Places (app#444): where your own ideas and packages can be held.
 * v1 lists and adds them; editing and archiving come later.
 */
export function MyPlacesClient() {
  const { data, isLoading, isError } = useMyPlaces();
  const places = (data ?? []).filter((p) => !p.archived);
  const [adding, setAdding] = useState(false);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-white">
          My places
        </h1>
        <p className="text-sm text-text-muted">
          Your home, a garden, a rooftop: places of your own where an event can
          happen. Only you see their addresses.
        </p>
      </header>

      {adding ? (
        <section className="rounded-2xl border border-white/10 bg-white/5 p-5">
          <PlaceForm
            onCreated={() => setAdding(false)}
            onCancel={() => setAdding(false)}
          />
        </section>
      ) : (
        <button
          type="button"
          onClick={() => setAdding(true)}
          className="rounded-xl bg-accent px-5 py-3 font-bold text-black"
        >
          + Add a place
        </button>
      )}

      {isLoading && (
        <p className="text-sm text-text-muted" role="status">
          Loading your places…
        </p>
      )}
      {isError && (
        <p className="text-sm text-red-400" role="alert">
          Your places couldn&apos;t be loaded. Please try again.
        </p>
      )}
      {!isLoading && !isError && places.length === 0 && !adding && (
        <p className="text-sm text-text-muted">You have no places yet.</p>
      )}
      {places.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Your places">
          {places.map((p) => (
            <li
              key={p.id}
              className="rounded-2xl border border-white/10 bg-white/5 p-4"
            >
              <p className="font-bold text-white">{p.name}</p>
              <p className="text-xs text-text-muted">
                {[p.city, p.state].filter(Boolean).join(", ")}
              </p>
              <p className="mt-2 text-sm text-white/70">{p.addressLine}</p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
