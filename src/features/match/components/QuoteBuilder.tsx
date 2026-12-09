"use client";

import React, { useMemo, useState } from "react";
import { formatCurrency } from "@/shared/lib/currency";
import { useQuotableListings } from "../hooks/useMatchRequests";
import type { QuoteLineInput } from "../types/matchRequest";

interface QuoteBuilderProps {
  foxerId: string;
  /** The request names a venue: the API adds its line, so items are optional. */
  venueName?: string | null;
  sending: boolean;
  onSend: (lines: QuoteLineInput[], note?: string) => void;
}

type Draft = { quantity: number; price: string };

/**
 * The Event Foxer's quotation (api#526): their own available services and
 * gear, each once, with a price. The venue line is added by the API. The
 * API checks everything again and snapshots the prices when it is sent.
 */
export function QuoteBuilder({
  foxerId,
  venueName,
  sending,
  onSend,
}: QuoteBuilderProps) {
  const { data, isLoading, isError } = useQuotableListings(foxerId);
  const [chosen, setChosen] = useState<Record<string, Draft>>({});
  const [note, setNote] = useState("");

  const listings = useMemo(() => data ?? [], [data]);
  const lines: QuoteLineInput[] = listings
    .filter((l) => chosen[l.id])
    .map((l) => ({
      kind: l.kind,
      listingId: l.id,
      // A service is quoted once; gear can be several.
      ...(l.kind === "asset" ? { quantity: chosen[l.id].quantity } : {}),
      price: Number(chosen[l.id].price),
    }));
  // An emptied price box is not a price of 0.
  const invalid =
    lines.some((l) => !(l.price >= 0)) ||
    Object.values(chosen).some((d) => d.price.trim() === "");
  const total = lines.reduce(
    (sum, l) => sum + (Number.isNaN(l.price) ? 0 : l.price) * (l.quantity ?? 1),
    0,
  );

  if (isLoading) {
    return (
      <p className="text-sm text-text-muted" role="status">
        Loading your services and gear…
      </p>
    );
  }
  if (isError) {
    return (
      <p className="text-sm text-red-400" role="alert">
        Your services and gear couldn&apos;t be loaded.
      </p>
    );
  }
  // Without a venue, a quotation needs at least one service or gear.
  if (listings.length === 0 && !venueName) {
    return (
      <p className="text-sm text-text-muted">
        You have no services or gear available to quote. Add or reopen a
        listing, then come back.
      </p>
    );
  }

  const toggle = (id: string, price: number) =>
    setChosen((prev) => {
      const next = { ...prev };
      if (next[id]) delete next[id];
      else next[id] = { quantity: 1, price: String(price) };
      return next;
    });

  return (
    <div className="space-y-4">
      <ul className="space-y-2">
        {listings.map((l) => {
          const draft = chosen[l.id];
          return (
            <li
              key={l.id}
              className="flex flex-wrap items-center gap-3 rounded-2xl border border-white/10 bg-white/5 p-3"
            >
              <label
                aria-label={`Add ${l.name} to the quotation`}
                className="flex min-w-0 grow items-center gap-3"
              >
                <input
                  type="checkbox"
                  checked={!!draft}
                  onChange={() => toggle(l.id, l.price)}
                  className="accent-[var(--color-accent)]"
                />
                <span className="min-w-0">
                  <span className="block truncate font-bold text-white">
                    {l.name}
                  </span>
                  <span className="block text-xs text-text-muted">
                    {l.kind === "service" ? "Service" : "Gear"}
                  </span>
                </span>
              </label>
              {draft && (
                <div className="flex items-center gap-2">
                  {l.kind === "asset" && (
                    <input
                      type="number"
                      min={1}
                      max={1000}
                      aria-label={`Quantity of ${l.name}`}
                      value={draft.quantity}
                      onChange={(e) =>
                        setChosen((p) => ({
                          ...p,
                          [l.id]: {
                            ...p[l.id],
                            quantity: Math.max(1, Number(e.target.value) || 1),
                          },
                        }))
                      }
                      className="w-16 rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-sm text-white"
                    />
                  )}
                  <input
                    type="number"
                    min={0}
                    step="0.01"
                    aria-label={`Price of ${l.name}`}
                    value={draft.price}
                    onChange={(e) =>
                      setChosen((p) => ({
                        ...p,
                        [l.id]: { ...p[l.id], price: e.target.value },
                      }))
                    }
                    className="w-28 rounded-lg border border-white/10 bg-black/20 px-2 py-1 text-sm text-white"
                  />
                </div>
              )}
            </li>
          );
        })}
      </ul>

      <label className="block space-y-1">
        <span className="text-xs font-bold uppercase tracking-widest text-text-muted">
          Note (optional)
        </span>
        <textarea
          value={note}
          maxLength={2000}
          onChange={(e) => setNote(e.target.value)}
          className="w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white"
          rows={3}
        />
      </label>

      <div className="flex items-center justify-between gap-4">
        <p className="text-sm text-text-muted">
          Items:{" "}
          <span className="font-bold text-white">{formatCurrency(total)}</span>
          <span className="block text-xs">
            {venueName
              ? `${venueName} and the fees are added when it's sent.`
              : "Fees are added when it's sent."}
          </span>
        </p>
        <button
          type="button"
          disabled={sending || (lines.length === 0 && !venueName) || invalid}
          onClick={() => onSend(lines, note.trim() || undefined)}
          className="rounded-full bg-accent px-6 py-3 font-bold text-black disabled:opacity-50"
        >
          {sending ? "Sending…" : "Send quotation"}
        </button>
      </div>
    </div>
  );
}
