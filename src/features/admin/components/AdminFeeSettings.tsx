"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  fetchFeeSettings,
  saveFeeSetting,
  type FeeSetting,
  type TransactionType,
} from "@/shared/api/platform-fee-configs";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { parsePercent } from "@/shared/lib/percent";

const FEE_SETTINGS_KEY = ["admin", "fee-settings"];

const HINT: Partial<Record<TransactionType, string>> = {
  event_item: "FoxPassport's fee on every venue, gear and service in an event",
  event_processing: "Added to the same event items, for card costs",
};

function FeeRow({
  setting,
  onSaved,
}: {
  setting: FeeSetting;
  onSaved: () => void;
}) {
  const queryClient = useQueryClient();
  const now = setting.percentage;
  const [draft, setDraft] = useState<string | null>(null);
  const text = draft ?? (now == null ? "" : String(now));
  const value = parsePercent(text);
  const changed = draft !== null && value !== now;
  const replaced = setting.inForce === false;

  const save = useMutation({
    mutationFn: (percentage: number) => saveFeeSetting(setting.key, percentage),
    onSuccess: async (_saved, percentage) => {
      toast.success(`${setting.label}: ${percentage}% from now on.`);
      await queryClient.invalidateQueries({ queryKey: FEE_SETTINGS_KEY });
      setDraft(null);
      onSaved();
    },
    onError: (error) =>
      toast.error(
        getApiErrorMessage(error, "Couldn't save the fee. Try again."),
      ),
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (value === null) {
      toast.error("Enter a percentage from 0 to 100, like 5 or 11.5.");
      return;
    }
    if (
      changed &&
      confirm(
        `Change "${setting.label}" from ${now ?? 0}% to ${value}%? New bookings use it right away.`,
      )
    ) {
      save.mutate(value);
    }
  };

  return (
    <form
      onSubmit={submit}
      className="flex flex-wrap items-center justify-between gap-3 py-3"
    >
      <div className="min-w-0 flex-1 basis-48">
        <label
          htmlFor={`fee-${setting.key}`}
          className="text-sm font-semibold text-white"
        >
          {setting.label}
        </label>
        <p className="text-xs text-white/40">
          {replaced
            ? "Only for bookings made before the service fee. "
            : HINT[setting.key]
              ? `${HINT[setting.key]}. `
              : ""}
          {replaced || setting.rule || setting.defaultPercentage == null
            ? null
            : "Standard rate, not changed yet."}
          {setting.fixedAmount
            ? ` Plus a fixed ${setting.fixedAmount}, set in its rule below.`
            : ""}
        </p>
      </div>
      <div className="flex items-center gap-2">
        <input
          id={`fee-${setting.key}`}
          type="text"
          inputMode="decimal"
          value={text}
          disabled={replaced}
          onChange={(e) => setDraft(e.target.value)}
          className="w-20 rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-right text-sm text-white outline-none focus:border-accent/40 disabled:opacity-40"
        />
        <span className="text-sm text-white/60">%</span>
        <button
          type="submit"
          disabled={!changed || save.isPending}
          aria-label={`Save ${setting.label}`}
          className="rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-black transition-all hover:opacity-90 disabled:opacity-30"
        >
          {save.isPending ? "Saving..." : "Save"}
        </button>
      </div>
    </form>
  );
}

/** Every fee FoxPassport adds to a price, each changed on its own. */
export default function AdminFeeSettings({ onSaved }: { onSaved: () => void }) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: FEE_SETTINGS_KEY,
    queryFn: fetchFeeSettings,
  });

  return (
    <section aria-labelledby="fee-settings-title">
      <h2
        id="fee-settings-title"
        className="text-xl font-display font-bold text-white"
      >
        Separate fees
      </h2>
      <p className="mt-0.5 text-sm text-white/40">
        Customers see one price with these included. A change applies to new
        bookings; events already booked keep their rates.
      </p>
      <div className="glass-card mt-4 divide-y divide-white/5 rounded-2xl border border-white/5 px-5 py-2">
        {isPending ? (
          <p className="py-6 text-center text-sm text-white/40">Loading...</p>
        ) : isError ? (
          <p className="py-6 text-center text-sm text-red-400" role="alert">
            Couldn&apos;t load the fees.{" "}
            <button
              type="button"
              onClick={() => refetch()}
              className="font-bold underline"
            >
              Try again
            </button>
          </p>
        ) : (
          data.map((setting) => (
            <FeeRow key={setting.key} setting={setting} onSaved={onSaved} />
          ))
        )}
      </div>
    </section>
  );
}
