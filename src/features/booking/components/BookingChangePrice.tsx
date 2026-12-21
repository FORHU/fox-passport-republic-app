"use client";

import type { ReactNode } from "react";
import { formatCurrency } from "@/shared/lib/currency";
import type { BookingChangeQuote } from "@/features/booking/types/booking.types";

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <dt className="text-text-muted">{label}</dt>
      <dd className="text-white font-medium text-right">{children}</dd>
    </div>
  );
}

/**
 * What a booking change costs, straight from the API's quote (app#624): what
 * is added, what comes back, and the new total. What was already booked keeps
 * its price, so it isn't listed. In the booking's own currency, never the one
 * the person browses in: it's what will be charged or refunded.
 */
export default function BookingChangePrice({
  quote,
  approved = false,
}: {
  quote: BookingChangeQuote;
  /** Agreed already: the difference is due now. */
  approved?: boolean;
}) {
  const money = (n: number) => formatCurrency(n, quote.currency);
  const { added, removed, priceDelta } = quote;

  return (
    <dl className="space-y-2">
      {added.totalAmount > 0 && (
        <>
          <Row label="Added">{money(added.itemsAmount)}</Row>
          {added.platformFeeAmount > 0 && (
            <Row label="Service fee on what is added">
              {money(added.platformFeeAmount)}
            </Row>
          )}
        </>
      )}
      {removed.totalAmount > 0 && (
        <Row
          label={
            removed.refundPercent < 100
              ? `Refund for what is removed (${removed.refundPercent}%, by the cancellation policy)`
              : "Refund for what is removed"
          }
        >
          -{money(removed.totalAmount)}
        </Row>
      )}
      {removed.totalAmount === 0 &&
        quote.lines.some((l) => l.kind === "reduction") && (
          <Row label="Refund for what is removed">
            None, by the cancellation policy
          </Row>
        )}
      <Row
        label={
          priceDelta > 0
            ? approved
              ? "To pay"
              : "To pay once approved"
            : priceDelta < 0
              ? "Refunded once approved"
              : "Price difference"
        }
      >
        <span className="font-bold text-accent">
          {priceDelta === 0 ? "None" : money(Math.abs(priceDelta))}
        </span>
      </Row>
      <Row label="New booking total">{money(quote.newTotal)}</Row>
    </dl>
  );
}
