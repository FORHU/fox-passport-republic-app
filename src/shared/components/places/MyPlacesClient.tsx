"use client";

import React, { useState } from "react";
import { PlacesLoadError } from "./PlacesLoadError";
import { useDeletePlace, useMyPlaces } from "@/shared/hooks/usePlaces";
import type { MyPlace } from "@/shared/api/places";
import { BackButton } from "@/shared/components/ui/BackButton";
import { PlaceForm } from "./PlaceForm";

/**
 * Your own Places (app#444): where your own ideas and packages can be held.
 * Lists, adds and deletes them (api#641); editing comes later.
 */
export function MyPlacesClient() {
  const { data, isLoading, isError, isFetching, refetch } = useMyPlaces();
  const places = (data ?? []).filter((p) => !p.archived);
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  return (
    <main className="mx-auto max-w-3xl space-y-6 px-4 py-6 font-body sm:py-10">
      <BackButton variant="label" fallback="/" className="min-h-11" />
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
        <PlacesLoadError retrying={isFetching} onRetry={() => void refetch()} />
      )}
      {!isLoading && !isError && places.length === 0 && !adding && (
        <div className="rounded-2xl border border-dashed border-white/15 p-6 text-center">
          <p className="font-bold text-white">You have no places yet.</p>
          <p className="mt-1 text-sm text-text-muted">
            Add one, then choose it when you plan your own idea or build a
            package.
          </p>
        </div>
      )}
      {places.length > 0 && (
        <ul className="grid gap-3 sm:grid-cols-2" aria-label="Your places">
          {places.map((p) => (
            <PlaceCard key={p.id} place={p} onDone={setNotice} />
          ))}
        </ul>
      )}
    </main>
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
      <p className="break-words font-bold text-white">{place.name}</p>
      <p className="text-xs text-text-muted">
        {[place.city, place.state].filter(Boolean).join(", ")}
      </p>
      <p className="mt-2 text-sm text-white/70">{place.addressLine}</p>

      {confirming ? (
        <div className="mt-3 space-y-2">
          <p className="text-sm font-bold text-white">Delete {place.name}?</p>
          <p className="text-sm text-text-muted">
            If nothing uses this place, it is deleted with its address. If an
            event, package or stamp uses it, it only leaves your list.
          </p>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={confirmDelete}
              disabled={remove.isPending}
              className="min-h-11 rounded-lg bg-red-500 px-4 text-sm font-bold text-white disabled:opacity-60"
            >
              {remove.isPending ? "Deleting…" : "Delete"}
            </button>
            <button
              type="button"
              onClick={() => setConfirming(false)}
              disabled={remove.isPending}
              className="min-h-11 rounded-lg border border-white/20 px-4 text-sm text-white"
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
          className="mt-1 inline-flex min-h-11 items-center text-sm font-semibold text-red-400 hover:underline"
        >
          Delete
        </button>
      )}
    </li>
  );
}
