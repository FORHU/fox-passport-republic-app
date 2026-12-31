"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  fetchCommission,
  saveCommission,
  type EventKeepingRate,
} from "@/features/dashboard/api/commission";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { formatCurrency } from "@/shared/lib/currency";
import { parsePercent } from "@/shared/lib/percent";

const COMMISSION_KEY = ["host-data", "commission"];
const EXAMPLE = 10_000;

/** The Event Foxer's one commission rate, for every event they create. */
export function CommissionCard() {
  const queryClient = useQueryClient();
  const {
    data: now,
    isError,
    refetch,
  } = useQuery({
    queryKey: COMMISSION_KEY,
    queryFn: fetchCommission,
  });
  const [draft, setDraft] = useState<string | null>(null);
  const [kept, setKept] = useState<EventKeepingRate[]>([]);
  const text = draft ?? (now == null ? "" : String(now));
  const value = parsePercent(text);

  const save = useMutation({
    mutationFn: saveCommission,
    onSuccess: (saved) => {
      queryClient.setQueryData(COMMISSION_KEY, saved.commissionPct);
      setDraft(null);
      setKept(saved.eventsKeepingTheirRate);
      toast.success(`Your commission is now ${saved.commissionPct}%.`);
    },
    onError: (error) =>
      toast.error(
        getApiErrorMessage(error, "Couldn't save your commission. Try again."),
      ),
  });

  if (isError) {
    return (
      <p className="text-sm text-red-400" role="alert">
        Couldn&apos;t load your commission.{" "}
        <button
          type="button"
          onClick={() => refetch()}
          className="font-bold underline"
        >
          Try again
        </button>
      </p>
    );
  }

  return (
    <section className="glass-card rounded-2xl border border-white/10 p-5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          if (value === null) {
            toast.error("Enter a percentage from 0 to 100, like 10 or 12.5.");
            return;
          }
          save.mutate(value);
        }}
        className="flex flex-wrap items-center justify-between gap-4"
      >
        <div className="min-w-0 flex-1 basis-64">
          <label htmlFor="commission-pct" className="font-bold text-white">
            Your commission
          </label>
          <p className="mt-0.5 text-sm text-white/50">
            {now === 0 && draft === null
              ? "It's 0% now, so you earn nothing on your events."
              : value !== null
                ? `On ${formatCurrency(EXAMPLE)} of venues, gear and services, you earn ${formatCurrency((EXAMPLE * value) / 100)}. It's added to the price customers see.`
                : "It's added to the price customers see."}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <input
            id="commission-pct"
            type="text"
            inputMode="decimal"
            value={text}
            disabled={now == null}
            onChange={(e) => setDraft(e.target.value)}
            className="w-20 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-right text-sm text-white outline-none focus:border-accent/40"
          />
          <span className="text-sm text-white/60">%</span>
          <button
            type="submit"
            disabled={draft === null || value === now || save.isPending}
            className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-black transition-all hover:opacity-90 disabled:opacity-30"
          >
            {save.isPending ? "Saving..." : "Save"}
          </button>
        </div>
      </form>
      {kept.length > 0 && (
        <p className="mt-3 text-xs text-white/50" role="status">
          Already booked, so their prices stay the same:{" "}
          {kept
            .map((e) =>
              e.commissionPct == null
                ? e.name
                : `${e.name} (${e.commissionPct}%)`,
            )
            .join(", ")}
        </p>
      )}
    </section>
  );
}
