"use client";

import React, { useState } from "react";
import { StyledSelect } from "@/shared/components/ui/StyledSelect";
import {
  FUNDING_NEED_LABEL,
  type FundingNeed,
  type OwnEvent,
} from "../types/fundingRequest.types";
import { useCreateFundingRequest } from "../hooks/useFundingRequests";

const INPUT =
  "w-full bg-surface-raised border border-white/10 rounded-xl px-4 py-3 text-white focus:outline-none focus:border-accent";

/** The largest amount the API accepts (its column is Decimal(12,2)). */
const MAX_AMOUNT = 9_999_999_999.99;

/**
 * An Event Foxer asks every Investor for funds or services for one of their
 * upcoming Events (api#537). The API checks the same rules; these only keep
 * the form from sending what it will refuse.
 */
export function CreateFundingRequestForm({
  events,
  specialties,
  onDone,
}: {
  events: OwnEvent[];
  specialties: { slug: string; name: string }[];
  onDone: () => void;
}) {
  const { mutateAsync: create, isPending } = useCreateFundingRequest();
  const [eventId, setEventId] = useState(events[0]?.id ?? "");
  const [needs, setNeeds] = useState<FundingNeed>("funds");
  const [amount, setAmount] = useState("");
  const [services, setServices] = useState<string[]>([]);
  const [purpose, setPurpose] = useState("");
  const [error, setError] = useState<string | null>(null);

  const asksFunds = needs !== "services";
  const asksServices = needs !== "funds";

  const toggleService = (slug: string) =>
    setServices((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug],
    );

  const problem = (): string | null => {
    if (!eventId) return "Choose one of your upcoming events.";
    if (purpose.trim().length < 10)
      return "Say what the help is for, in at least 10 characters.";
    const value = Number(amount);
    if (asksFunds && !(value > 0)) return "Enter how much money you need.";
    if (asksFunds && value > MAX_AMOUNT)
      return "The amount can't be more than 9,999,999,999.99.";
    if (asksServices && services.length === 0)
      return "Choose at least one service you need.";
    return null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const why = problem();
    setError(why);
    if (why) return;
    try {
      await create({
        eventId,
        purpose: purpose.trim(),
        needs,
        amountNeeded: asksFunds ? Number(amount) : undefined,
        servicesNeeded: asksServices ? services : undefined,
      });
      onDone();
    } catch {
      // The hook shows why in a toast; the answers stay to fix and resend.
    }
  };

  if (events.length === 0) {
    return (
      <p className="rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/60">
        You have no upcoming events to ask funding for.
      </p>
    );
  }

  return (
    <form
      onSubmit={submit}
      className="space-y-4 bg-surface border border-white/10 rounded-2xl p-5"
    >
      <div>
        <p className="block text-sm font-medium text-white mb-1">Event *</p>
        <StyledSelect
          value={eventId}
          onChange={setEventId}
          options={events.map((ev) => ({
            value: ev.id,
            label: ev.startAt
              ? `${ev.name} · ${new Date(ev.startAt).toLocaleDateString()}`
              : ev.name,
          }))}
          className="bg-surface-raised"
        />
      </div>

      <div>
        <p className="block text-sm font-medium text-white mb-1">
          What do you need? *
        </p>
        <StyledSelect
          value={needs}
          onChange={(v) => setNeeds(v as FundingNeed)}
          options={(Object.keys(FUNDING_NEED_LABEL) as FundingNeed[]).map(
            (value) => ({ value, label: FUNDING_NEED_LABEL[value] }),
          )}
          className="bg-surface-raised"
        />
      </div>

      {asksFunds && (
        <div>
          <label
            htmlFor="funding-amount"
            className="block text-sm font-medium text-white mb-1"
          >
            Amount needed (PHP) *
          </label>
          <input
            id="funding-amount"
            type="number"
            min={1}
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            placeholder="e.g. 20000"
            className={INPUT}
          />
        </div>
      )}

      {asksServices && (
        <div>
          <p className="block text-sm font-medium text-white mb-2">
            Services needed *
          </p>
          <div className="flex flex-wrap gap-2">
            {specialties.map((s) => {
              const on = services.includes(s.slug);
              return (
                <button
                  key={s.slug}
                  type="button"
                  aria-pressed={on}
                  onClick={() => toggleService(s.slug)}
                  className={`px-3 py-1.5 rounded-lg border text-sm transition ${
                    on
                      ? "bg-accent/15 border-accent text-accent"
                      : "bg-white/5 border-white/10 text-white/70 hover:text-white"
                  }`}
                >
                  {s.name}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div>
        <label
          htmlFor="funding-purpose"
          className="block text-sm font-medium text-white mb-1"
        >
          What is it for? *
        </label>
        <textarea
          id="funding-purpose"
          rows={3}
          value={purpose}
          onChange={(e) => setPurpose(e.target.value)}
          placeholder="e.g. Cover the venue's price for the gala night"
          className={`${INPUT} resize-none`}
        />
      </div>

      {error && (
        <p
          role="alert"
          className="rounded-xl border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-400"
        >
          {error}
        </p>
      )}

      <div className="flex gap-3">
        <button
          type="button"
          onClick={onDone}
          disabled={isPending}
          className="flex-1 py-3 rounded-xl bg-white/5 text-white/60 font-bold hover:bg-white/10 transition"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isPending}
          className="flex-1 py-3 rounded-xl bg-accent text-black font-bold hover:bg-accent-hover transition disabled:opacity-50"
        >
          {isPending ? "Posting..." : "Post request"}
        </button>
      </div>
    </form>
  );
}
