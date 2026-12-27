"use client";

import {
  useEventBuilderStore,
  type PackageBilling,
} from "@/features/event/store/useEventBuilderStore";

const CHOICES: { value: PackageBilling; label: string; hint: string }[] = [
  {
    value: "per_day",
    label: "Per day",
    hint: "The price is charged for each day booked.",
  },
  {
    value: "per_event",
    label: "Per event",
    hint: "One price for the whole event, however many days.",
  },
];

/**
 * How the package's price is charged (api#858): for each day booked (the
 * default, and how every package was priced before), or once for the whole
 * event. Bookings already made keep the choice they were booked with.
 * Reads and writes the builder store itself, like BookingWindowFields.
 */
export function PackageBillingField() {
  const billing = useEventBuilderStore((s) => s.billing);
  const setBilling = useEventBuilderStore((s) => s.setBilling);

  return (
    <fieldset className="min-w-0">
      <legend className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block">
        Price charged
      </legend>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {CHOICES.map((c) => (
          <label
            key={c.value}
            htmlFor={`package-billing-${c.value}`}
            aria-label={`${c.label}: ${c.hint}`}
            className={`flex items-start gap-3 bg-white/5 px-4 py-3 rounded-xl border cursor-pointer transition-colors ${
              billing === c.value ? "border-accent/40" : "border-white/5"
            }`}
          >
            <input
              id={`package-billing-${c.value}`}
              type="radio"
              name="package-billing"
              value={c.value}
              checked={billing === c.value}
              onChange={() => setBilling(c.value)}
              className="mt-0.5 accent-accent"
            />
            <span className="min-w-0">
              <span className="block text-sm text-white">{c.label}</span>
              <span className="block text-xs text-text-muted">{c.hint}</span>
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
