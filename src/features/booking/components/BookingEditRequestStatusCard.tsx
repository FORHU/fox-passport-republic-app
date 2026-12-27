"use client";

import React, { useState } from "react";
import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { apiErrorCode, getApiErrorMessage } from "@/shared/lib/apiError";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import {
  approveBookingEditRequest,
  declineBookingEditRequest,
  withdrawBookingEditRequest,
  confirmBookingEditDeltaPayment,
} from "@/features/booking/api/bookings";
import type { BookingEditRequest } from "@/features/booking/types/booking.types";
import StripePaymentForm from "./StripePaymentForm";
import BookingChangePrice from "./BookingChangePrice";
import { formatCurrency } from "@/shared/lib/currency";
import { lastDayOf } from "@/shared/lib/bookingDates";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "",
);

interface Props {
  request: BookingEditRequest;
  onChanged: (request: BookingEditRequest) => void;
}

/** What was asked for, so the provider knows what they are answering. */
function askedFor(request: BookingEditRequest): string[] {
  const day = (value: string | Date) =>
    new Date(value).toLocaleDateString(undefined, { dateStyle: "medium" });
  const { proposedStartDate: start, proposedEndDate: end } = request;
  const first = start && day(start);
  // An end at midnight belongs to the day before it.
  const last = end && day(lastDayOf(start ?? new Date(0), end));
  const dates = !first
    ? last && `New last day: ${last}`
    : !last || last === first
      ? `New date: ${first}`
      : `New dates: ${first} – ${last}`;
  return [
    ...(dates ? [dates] : []),
    ...(request.proposedQuantity != null
      ? [`New quantity: ${request.proposedQuantity}`]
      : []),
    ...(request.proposedGuestCount != null
      ? [`New number of guests: ${request.proposedGuestCount}`]
      : []),
    ...(request.reason ? [`“${request.reason}”`] : []),
  ];
}

export default function BookingEditRequestStatusCard({
  request,
  onChanged,
}: Props) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  // The API refunded the payment: the change could no longer be made.
  const [refunded, setRefunded] = useState("");
  const [declining, setDeclining] = useState(false);
  const [declineReason, setDeclineReason] = useState("");

  if (
    !refunded &&
    (request.status === "withdrawn" || request.status === "expired")
  ) {
    return null;
  }

  const run = async (
    action: (id: string) => Promise<BookingEditRequest>,
    fallback: string,
  ) => {
    setBusy(true);
    setError("");
    try {
      const updated = await action(request.id);
      onChanged({ ...request, ...updated });
    } catch (e) {
      const message = getApiErrorMessage(e, fallback);
      if (apiErrorCode(e) === "CHANGE_NOT_APPLIED") setRefunded(message);
      else setError(message);
    } finally {
      setBusy(false);
    }
  };

  const needsPayment =
    request.status === "approved" &&
    !request.appliedAt &&
    !refunded &&
    // The person who booked pays; the provider sees that it waits.
    request.canWithdraw &&
    request.deltaClientSecret;
  const currency = request.priceQuote?.currency;
  const waitsForPayment =
    request.status === "approved" &&
    !request.appliedAt &&
    request.priceDelta > 0;

  return (
    <div className="glass-panel rounded-3xl p-6 border border-white/10">
      <div className="flex items-center justify-between mb-3">
        <h3 className="text-sm font-bold text-white uppercase tracking-widest flex items-center gap-2">
          <span className="material-symbols-outlined text-[18px] text-accent">
            edit_calendar
          </span>
          Requested Change
        </h3>
        <span
          className={`px-3 py-1 rounded-full text-xs font-bold uppercase tracking-wider border ${
            request.status === "pending"
              ? "bg-yellow-400/20 text-yellow-400 border-yellow-400/30"
              : request.status === "approved"
                ? "bg-green-400/20 text-green-400 border-green-400/30"
                : "bg-red-400/20 text-red-400 border-red-400/30"
          }`}
        >
          {request.status}
        </span>
      </div>

      {request.status === "pending" && (
        <p className="text-sm text-white/50">
          {request.canApprove
            ? "The citizen asked to change this booking"
            : "Waiting for the provider to respond"}
          {!request.priceQuote && request.priceDelta !== 0 && (
            <>
              {" "}
              — price will {request.priceDelta > 0
                ? "increase"
                : "decrease"} by {formatCurrency(Math.abs(request.priceDelta))}
            </>
          )}
          .
        </p>
      )}

      {request.status === "pending" &&
        askedFor(request).map((line) => (
          <p key={line} className="mt-1 text-sm text-white/80 break-words">
            {line}
          </p>
        ))}

      {request.priceQuote &&
        (request.status === "pending" || waitsForPayment) &&
        !refunded && (
          <div className="mt-3">
            <BookingChangePrice
              quote={request.priceQuote}
              approved={waitsForPayment}
            />
          </div>
        )}

      {refunded && <InlineAlert tone="warning">{refunded}</InlineAlert>}

      {request.status === "declined" && (
        <p className="text-sm text-white/50">
          The provider declined this request
          {request.declineReason ? `: ${request.declineReason}` : "."}
        </p>
      )}

      {request.status === "approved" && request.appliedAt && (
        <p className="text-sm text-green-400/80">
          Approved and applied to the booking.
        </p>
      )}

      {waitsForPayment && !needsPayment && !refunded && (
        <p className="mt-3 text-sm text-white/60">
          Approved. The booking changes once the price difference is paid.
        </p>
      )}

      {needsPayment && (
        <div className="mt-3 space-y-3">
          <p className="text-sm text-white/60">
            Approved! Pay the price difference of{" "}
            <span className="text-white font-bold">
              {formatCurrency(request.priceDelta, currency)}
            </span>{" "}
            by{" "}
            {new Date(request.expiresAt).toLocaleString(undefined, {
              dateStyle: "medium",
              timeStyle: "short",
            })}{" "}
            to confirm the change. Until then your booking stays as it is.
          </p>
          <Elements
            stripe={stripePromise}
            options={{ clientSecret: request.deltaClientSecret! }}
          >
            <StripePaymentForm
              totalAmount={request.priceDelta}
              currency={currency}
              onSuccess={() =>
                run(
                  confirmBookingEditDeltaPayment,
                  "Your payment went through, but we couldn't update the booking yet. Refresh the page in a minute.",
                )
              }
            />
          </Elements>
        </div>
      )}

      {error && (
        <p role="alert" className="text-red-400 text-xs mt-2">
          {error}
        </p>
      )}

      {request.status === "pending" && request.canApprove && declining && (
        <div className="mt-4 space-y-3">
          <label className="block text-sm text-white/60">
            Why are you saying no? (optional)
            <textarea
              value={declineReason}
              onChange={(e) => setDeclineReason(e.target.value)}
              rows={2}
              className="mt-1 w-full rounded-2xl border border-white/10 bg-black/20 px-3 py-2 text-sm text-white resize-none"
            />
          </label>
          <div className="flex gap-3">
            <button
              onClick={() => setDeclining(false)}
              disabled={busy}
              className="flex-1 min-h-11 rounded-2xl border border-white/10 text-white text-sm font-bold hover:bg-white/5 disabled:opacity-60"
            >
              Back
            </button>
            <button
              onClick={() =>
                run(
                  (id) =>
                    declineBookingEditRequest(
                      id,
                      declineReason.trim() || undefined,
                    ),
                  "Couldn't decline this change.",
                )
              }
              disabled={busy}
              className="flex-1 min-h-11 rounded-2xl bg-red-500 text-white text-sm font-bold disabled:opacity-60"
            >
              Decline change
            </button>
          </div>
        </div>
      )}

      {request.status === "pending" && request.canApprove && !declining && (
        <div className="mt-4 flex gap-3">
          <button
            onClick={() => setDeclining(true)}
            disabled={busy}
            className="flex-1 min-h-11 rounded-2xl border border-white/10 text-white text-sm font-bold hover:bg-white/5 disabled:opacity-60"
          >
            Decline
          </button>
          <button
            onClick={() =>
              run(approveBookingEditRequest, "Couldn't approve this change.")
            }
            disabled={busy}
            className="flex-1 min-h-11 rounded-2xl bg-accent text-black text-sm font-bold disabled:opacity-60"
          >
            Approve
          </button>
        </div>
      )}

      {/* Nothing is left to withdraw once it is answered no, or in effect. */}
      {request.canWithdraw &&
        !refunded &&
        !request.appliedAt &&
        request.status !== "declined" && (
          <button
            onClick={() =>
              run(withdrawBookingEditRequest, "Couldn't withdraw this request.")
            }
            disabled={busy}
            className="mt-4 text-xs text-white/40 hover:text-red-400 transition-colors underline disabled:opacity-60"
          >
            Withdraw request
          </button>
        )}
    </div>
  );
}
