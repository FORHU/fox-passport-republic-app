"use client";

import React, { useState } from "react";
import DateRangePicker from "@/shared/components/ui/DateRangePicker";

/**
 * Pick a day or a range of days and block it (or, when `onUnblock` is given,
 * unblock it). Shared by a Foxer's own days off and a venue's calendar.
 * A single day is a range whose end is its start: leave the end empty.
 */
export function BlockRangeForm({
  onBlock,
  onUnblock,
  disabledDates,
  loading = false,
  withReason = false,
  blockLabel = "Block these days",
}: {
  onBlock: (start: string, end: string, reason?: string) => Promise<void>;
  onUnblock?: (start: string, end: string) => Promise<void>;
  /** Days that can't be part of the range — e.g. ones already booked. */
  disabledDates?: Set<string>;
  loading?: boolean;
  withReason?: boolean;
  blockLabel?: string;
}) {
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);

  const end = endDate || startDate;
  const ready = !!startDate && !busy && !loading;

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    try {
      await action();
      setStartDate("");
      setEndDate("");
      setReason("");
    } catch {
      // The caller says what went wrong; keep the picked dates to retry.
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-3">
      <DateRangePicker
        startDate={startDate}
        endDate={endDate}
        onStartChange={setStartDate}
        onEndChange={setEndDate}
        startLabel="From"
        endLabel="To (optional)"
        showSummary={false}
        disabledDates={disabledDates}
        loading={loading}
      />
      {withReason && (
        <input
          type="text"
          value={reason}
          maxLength={200}
          onChange={(e) => setReason(e.target.value)}
          placeholder="Note for yourself (optional) — e.g. holiday"
          aria-label="Note for yourself (optional)"
          className="w-full rounded-xl border border-white/10 bg-black/20 px-4 py-2.5 text-sm text-white placeholder:text-white/30 focus:border-accent/50 focus:outline-none"
        />
      )}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          disabled={!ready}
          onClick={() =>
            run(() => onBlock(startDate, end, reason.trim() || undefined))
          }
          className="px-5 py-2.5 rounded-full bg-accent text-black text-sm font-bold disabled:opacity-40 disabled:cursor-not-allowed"
        >
          {busy ? "Saving…" : blockLabel}
        </button>
        {onUnblock && (
          <button
            type="button"
            disabled={!ready}
            onClick={() => run(() => onUnblock(startDate, end))}
            className="px-5 py-2.5 rounded-full border border-white/15 text-sm font-bold text-white/80 hover:bg-white/10 disabled:opacity-40 disabled:cursor-not-allowed"
          >
            Unblock these days
          </button>
        )}
      </div>
    </div>
  );
}

export default BlockRangeForm;
