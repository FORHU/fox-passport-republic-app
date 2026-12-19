"use client";

import React, { useState } from "react";
import { useDeletePlace, useMyPlaces } from "@/shared/hooks/usePlaces";
import type { MyPlace } from "@/shared/api/places";
import { PlaceForm } from "./PlaceForm";

/**
 * Your own Places (app#444): where your own ideas and packages can be held.
 * Lists, adds and deletes them (api#641); editing comes later.
 */
export function MyPlacesClient() {
  const { data, isLoading, isError } = useMyPlaces();
  const places = (data ?? []).filter((p) => !p.archived);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <div className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <header className="space-y-1">
        <h1 className="font-display text-3xl font-bold text-white">
          My places
        </h1>
        <p className="text-sm text-text-muted">
          Places you own, like your home, a garden or a rooftop, where an event
          can happen. Venues you save with the heart aren&apos;t listed here.
        </p>
        <p className="text-sm text-text-muted">
          A place&apos;s exact address is shared only with people taking part in
          an event there (its hosts, confirmed guests and assigned suppliers)
          and with FoxPassport reviewers when needed. Everyone else sees only
          its name and city.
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

      {notice && (
        <p className="text-sm text-white/80" role="status">
          {notice}
        </p>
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
            <PlaceCard key={p.id} place={p} onDone={setNotice} />
          ))}
        </ul>
      )}
    </div>
  );
}

function PlaceCard({
  place,
  onDone,
}: {
  place: MyPlace;
  onDone: (notice: string) => void;
}) {
  const remove = useDeletePlace();
  const [confirming, setConfirming] = useState(false);

  const confirmDelete = () =>
    remove.mutate(place.id, {
      onSuccess: ({ removed }) =>
        onDone(
          removed
            ? `${place.name} was deleted, with its address.`
            : `${place.name} was removed from your list. Its address is kept because an event, package or stamp uses it.`,
        ),
    });

  return (
    <li className="rounded-2xl border border-white/10 bg-white/5 p-4">
      <p className="font-bold text-white">{place.name}</p>
      <p className="text-xs text-text-muted">
        {[place.city, place.state].filter(Boolean).join(", ")}
      </p>
      <p className="mt-2 text-sm text-white/70">{place.addressLine}</p>

      {confirming ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm text-white">Delete {place.name}?</p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={remove.isPending}
              className="rounded-lg bg-red-500 px-3 py-1.5 text-sm font-bold text-white disabled:opacity-60"
            >
              {remove.isPending ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={remove.isPending}
              className="rounded-lg border border-white/20 px-3 py-1.5 text-sm text-white"
            >
              Keep it
            </button>
          </div>
          {remove.isError && (
            <p className="text-sm text-red-400" role="alert">
              {place.name} couldn&apos;t be deleted. Please try again.
            </p>
          )}
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setConfirming(true)}
          aria-label={`Delete ${place.name}`}
          className="mt-3 text-sm font-semibold text-red-400 hover:underline"
        >
          Delete
        </button>
      )}
    </li>
  );
}
