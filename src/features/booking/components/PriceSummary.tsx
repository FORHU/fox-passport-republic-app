"use client";

import type { ReactNode } from "react";
import { useCurrency } from "@/shared/providers/CurrencyProvider";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { chargedPeriods } from "@/shared/lib/rateUnit";
import type { PriceQuote } from "@/features/booking/api/bookings";
import type { PriceQuoteState } from "@/features/booking/hooks/usePriceQuote";

function Row({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="flex justify-between gap-4 text-sm">
      <span className="text-text-muted">{label}</span>
      <span className="text-white font-medium text-right">{children}</span>
    </div>
  );
}

/**
 * The price lines, voucher box and total of a booking page, straight from the
 * API's quote (app#615). Without a quote there is no total on the page: it
 * says what is missing, or that the price is loading or couldn't be worked
 * out, with a way to try again.
 */
export function PriceSummary({
  price,
  waitingFor,
  priceLabel,
  vouchers = false,
  feesIncluded = false,
  children,
}: {
  price: Pick<
    PriceQuoteState,
    "isLoading" | "error" | "retry" | "changedFrom" | "voucher"
  > & { quote: PriceQuote | null };
  /** What the person still has to choose, e.g. "Pick your dates to see the price." */
  waitingFor: string;
  /** Names the amount above the fee, e.g. "Package price". */
  priceLabel: string;
  vouchers?: boolean;
  /** The price above has the fees inside, as a per-event package's (api#858). */
  feesIncluded?: boolean;
  /** More lines from the same quote, under the price. */
  children?: ReactNode;
}) {
  const { format } = useCurrency();
  const { quote, voucher } = price;

  return (
    <div className="space-y-4" aria-busy={price.isLoading}>
      {quote && (
        <>
          <Row label="Charged for">
            {format(quote.unitPrice)} ×{" "}
            {chargedPeriods(quote.periods, quote.billingRate)}
            {/* Flat-rate gear is one price whatever the quantity (api#859). */}
            {quote.quantity > 1 &&
              quote.billingRate !== "flat" &&
              ` × ${quote.quantity}`}
          </Row>
          <Row label={priceLabel}>{format(quote.subtotalAmount)}</Row>
          {children}
          {quote.discountAmount > 0 && (
            <div className="flex justify-between gap-4 text-sm text-green-400">
              <span>
                {voucher.code
                  ? `Voucher (${voucher.code})`
                  : "Discount applied automatically"}
              </span>
              <span>-{format(quote.discountAmount)}</span>
            </div>
          )}
          <Row label="Service fee">
            {feesIncluded ? "Included" : format(quote.platformFeeAmount)}
          </Row>
        </>
      )}

      {vouchers &&
        (voucher.code ? (
          <button
            type="button"
            onClick={voucher.remove}
            className="min-h-11 text-xs text-white/60 underline hover:text-white"
          >
            Remove voucher {voucher.code}
          </button>
        ) : (
          <div className="flex gap-2">
            <input
              aria-label="Voucher code"
              type="text"
              placeholder="Voucher code"
              value={voucher.input}
              onChange={(e) => voucher.setInput(e.target.value)}
              className="flex-1 min-w-0 min-h-11 bg-black/30 border border-white/15 rounded-xl px-3 py-2 text-sm text-white uppercase placeholder:normal-case placeholder:text-white/40 focus:outline-none focus:border-accent"
            />
            <button
              type="button"
              onClick={voucher.apply}
              disabled={voucher.checking || !voucher.input.trim() || !quote}
              className="shrink-0 min-h-11 px-4 py-2 bg-white/10 hover:bg-white/20 rounded-xl text-xs font-bold text-white transition-colors disabled:opacity-50"
            >
              {voucher.checking ? "…" : "Apply"}
            </button>
          </div>
        ))}
      {vouchers && voucher.error && (
        <p role="alert" className="text-xs text-red-400">
          {voucher.error}
        </p>
      )}

      <div className="h-px bg-white/10" />

      {price.changedFrom !== null && quote && (
        <InlineAlert tone="warning">
          The price changed from {format(price.changedFrom)} to{" "}
          {format(quote.totalAmount)}. Nothing was booked. Check it, then book
          again.
        </InlineAlert>
      )}

      {quote ? (
        <div className="flex justify-between items-end gap-4">
          <span className="text-sm font-bold text-white">Total</span>
          <span className="text-2xl font-display font-bold text-accent">
            {format(quote.totalAmount)}
          </span>
        </div>
      ) : price.error ? (
        <div className="space-y-3">
          <InlineAlert tone="error">{price.error}</InlineAlert>
          <button
            type="button"
            onClick={price.retry}
            className="min-h-11 w-full rounded-xl border border-white/15 px-4 text-sm font-bold text-white hover:bg-white/5"
          >
            Try again
          </button>
        </div>
      ) : (
        <p role="status" className="text-sm text-text-muted">
          {price.isLoading ? "Working out the price…" : waitingFor}
        </p>
      )}
    </div>
  );
}
