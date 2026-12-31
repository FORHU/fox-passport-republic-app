"use client";

import { eventPriceError } from "@/features/event/lib/packagePricing";
import { PRICE_MAX } from "@/shared/lib/limits";
import {
  useEventBuilderStore,
  type PackageBilling,
} from "@/features/event/store/useEventBuilderStore";

const CHOICES: { value: PackageBilling; label: string; hint: string }[] = [
  {
    value: "per_day",
    label: "Per day",
    hint: "Your listings' prices, charged for each day booked.",
  },
  {
    value: "per_event",
    label: "Per event",
    hint: "One price you set for the whole event, however many days.",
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
  const eventPrice = useEventBuilderStore((s) => s.eventPrice);
  const setEventPrice = useEventBuilderStore((s) => s.setEventPrice);
  const priceMsg = eventPriceError({ billing, eventPrice });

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
      {billing === "per_event" && (
        <div className="mt-4">
          <label
            htmlFor="package-event-price"
            className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block"
          >
            Price for the whole event (₱)
          </label>
          <input
            id="package-event-price"
            type="number"
            inputMode="decimal"
            min="0.01"
            max={PRICE_MAX}
            step="0.01"
            required
            value={eventPrice}
            onChange={(e) => setEventPrice(e.target.value)}
            aria-invalid={!!priceMsg}
            aria-describedby="package-event-price-hint"
            className="w-full bg-white/5 px-4 py-3 rounded-xl border border-white/5 text-sm text-white focus:border-accent/40 focus:outline-none"
          />
          <p
            id="package-event-price-hint"
            className="mt-1.5 text-xs text-text-muted"
          >
            What the Citizen pays, fees included. Your Suppliers are paid their
            own rates from it for the days they work, so it has to cover them on
            your longest events: a booking it can&apos;t cover is refused until
            you raise it.
          </p>
          {priceMsg && (
            <p role="alert" className="mt-1.5 text-xs text-red-400">
              {priceMsg}
            </p>
          )}
        </div>
      )}
    </fieldset>
  );
}
