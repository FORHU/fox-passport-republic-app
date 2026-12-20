"use client";

import React, { useState, useId } from "react";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { createBookingEditRequest } from "@/features/booking/api/bookings";
import { dayKey, lastDayOf, moveByDays } from "@/shared/lib/bookingDates";
import type { BookingEditRequest } from "@/features/booking/types/booking.types";

type BookingType = "service" | "asset" | "booking";

interface Props {
  bookingType: BookingType;
  bookingId: string;
  /** The booking's current quantity (asset) or guestCount (service). */
  currentQuantityOrGuestCount: number;
  /** The booking's current start date (asset startDate / service scheduledDate), as an ISO date string. */
  currentStartDate: string;
  /** The booking's current end date, if any, as an ISO date string. */
  currentEndDate: string | null;
  onClose: () => void;
  onSubmitted: (request: BookingEditRequest) => void;
}

export default function RequestBookingEditModal({
  bookingType,
  bookingId,
  currentQuantityOrGuestCount,
  currentStartDate,
  currentEndDate,
  onClose,
  onSubmitted,
}: Props) {
  const isAsset = bookingType === "asset";
  // A quantity multiplier (proposedQuantity) only ever applies to an Asset
  // booking; both Service and direct-venue Booking guest counts are
  // capacity/informational only (proposedGuestCount, no price impact).
  const isAssetQuantity = isAsset;
  // A direct-venue Booking has a real end date too, same as an Asset
  // booking — only a Service booking's end date is optional/absent.
  const showEndDate = bookingType === "asset" || bookingType === "booking";
  const fieldId = useId();
  const [quantityOrGuests, setQuantityOrGuests] = useState(
    currentQuantityOrGuestCount,
  );
  const bookedStart = dayKey(new Date(currentStartDate));
  const bookedEnd = currentEndDate
    ? dayKey(lastDayOf(currentStartDate, currentEndDate))
    : "";
  const [startDate, setStartDate] = useState(bookedStart);
  const [endDate, setEndDate] = useState(bookedEnd);
  const [reason, setReason] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const hasChanges =
    quantityOrGuests !== currentQuantityOrGuestCount ||
    startDate !== bookedStart ||
    (!!currentEndDate && endDate !== bookedEnd);

  // The booking keeps its time of day on its new dates. Without an end date to
  // pick, it keeps its length too: its end moves with its start.
  const proposedDates = () => {
    const movedStart =
      startDate !== bookedStart
        ? moveByDays(currentStartDate, bookedStart, startDate)
        : undefined;
    let movedEnd: Date | undefined;
    if (!showEndDate) {
      if (movedStart && currentEndDate)
        movedEnd = moveByDays(currentEndDate, bookedStart, startDate);
    } else if (endDate && endDate !== bookedEnd) {
      movedEnd = currentEndDate
        ? moveByDays(currentEndDate, bookedEnd, endDate)
        : new Date(`${endDate}T23:59:59`);
    }
    return {
      proposedStartDate: movedStart?.toISOString(),
      proposedEndDate: movedEnd?.toISOString(),
    };
  };

  const handleSubmit = async () => {
    if (!hasChanges) {
      setError("Change something before submitting.");
      return;
    }
    if (!startDate || (bookedEnd && !endDate)) {
      setError("Choose a date.");
      return;
    }
    if (showEndDate && endDate && endDate < startDate) {
      setError("The end date must be on or after the start date.");
      return;
    }
    setSubmitting(true);
    setError("");
    try {
      const request = await createBookingEditRequest({
        bookingKind: bookingType,
        bookingId,
        proposedQuantity:
          isAssetQuantity && quantityOrGuests !== currentQuantityOrGuestCount
            ? quantityOrGuests
            : undefined,
        proposedGuestCount:
          !isAssetQuantity && quantityOrGuests !== currentQuantityOrGuestCount
            ? quantityOrGuests
            : undefined,
        ...proposedDates(),
        reason: reason || undefined,
      });
      onSubmitted(request);
    } catch (e: any) {
      setError(getApiErrorMessage(e, "Couldn't submit your request. Check the dates and try again."));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-100 flex items-end sm:items-center justify-center bg-black/70 px-4 pb-4 sm:pb-0">
      <div className="glass-panel rounded-3xl p-8 border border-white/10 max-w-sm w-full animate-in slide-in-from-bottom-4 duration-300">
        <div className="mb-6">
          <span className="material-symbols-outlined text-accent text-4xl block mb-3">
            edit_calendar
          </span>
          <h3 className="text-xl font-display font-bold text-white mb-1">
            Request a Change
          </h3>
          <p className="text-sm text-text-muted leading-relaxed">
            Propose a new {isAssetQuantity ? "quantity or " : ""}date. The provider
            has to approve it before anything changes — if the price moves,
            you&apos;ll be charged or refunded the difference.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="text-[10px] text-white/40 uppercase tracking-wider font-bold mb-1.5 block">
              {isAssetQuantity ? "Quantity" : "Guest Count"}
            </label>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() =>
                  setQuantityOrGuests((q) => Math.max(1, q - 1))
                }
                className="h-9 w-9 rounded-xl border border-white/10 text-white flex items-center justify-center hover:bg-white/5"
              >
                −
              </button>
              <span className="text-white font-bold w-8 text-center">
                {quantityOrGuests}
              </span>
              <button
                type="button"
                onClick={() => setQuantityOrGuests((q) => q + 1)}
                className="h-9 w-9 rounded-xl border border-white/10 text-white flex items-center justify-center hover:bg-white/5"
              >
                +
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor={`${fieldId}-start`} className="text-[10px] text-white/40 uppercase tracking-wider font-bold mb-1.5 block">
                {showEndDate ? "Start Date" : "Date"}
              </label>
              <input id={`${fieldId}-start`}
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm"
              />
            </div>
            {showEndDate && (
              <div>
                <label htmlFor={`${fieldId}-end`} className="text-[10px] text-white/40 uppercase tracking-wider font-bold mb-1.5 block">
                  End Date
                </label>
                <input id={`${fieldId}-end`}
                  type="date"
                  value={endDate}
                  onChange={(e) => setEndDate(e.target.value)}
                  className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm"
                />
              </div>
            )}
          </div>

          <div>
            <label htmlFor={`${fieldId}-reason`} className="text-[10px] text-white/40 uppercase tracking-wider font-bold mb-1.5 block">
              Reason (optional)
            </label>
            <textarea id={`${fieldId}-reason`}
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              className="w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2 text-white text-sm resize-none"
              placeholder="Let the provider know why you're asking"
            />
          </div>

          {error && (
            <div className="flex items-start gap-2 bg-red-500/10 border border-red-500/30 rounded-xl p-3">
              <span className="material-symbols-outlined text-red-400 text-[16px] mt-0.5 shrink-0">
                error
              </span>
              <p className="text-red-400 text-xs">{error}</p>
            </div>
          )}
        </div>

        <div className="flex gap-3 mt-6">
          <button
            onClick={onClose}
            className="flex-1 py-3 rounded-2xl border border-white/10 text-white font-bold text-sm hover:bg-white/5 transition-all"
          >
            Cancel
          </button>
          <button
            onClick={handleSubmit}
            disabled={submitting}
            className="flex-1 py-3 rounded-2xl bg-accent text-black font-bold text-sm active:scale-95 transition-all disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Send Request"}
          </button>
        </div>
      </div>
    </div>
  );
}
