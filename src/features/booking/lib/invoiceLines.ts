/* The booking as `GET /bookings/:id` returns it is untyped across this feature. */

const KINDS = [
  ["venueTransactions", "venue", "Venue Reservation"],
  ["assetTransactions", "asset", "Gear Rental"],
  ["serviceTransactions", "service", "Talent Service"],
] as const;

/** A line its Supplier refused, or that was taken off: not charged. */
const OFF = ["rejected", "cancelled"];

const cents = (amount: unknown) => Math.round(Number(amount) * 100);

export interface InvoiceLines {
  lines: { label: string; amount: number }[];
  /** Each line has its fees in it, and together they are the total. */
  allIncluded: boolean;
}

/**
 * What a booking's invoice lists. For the customer, when every line carries its stored fees and
 * they add up to `total`, each amount is the full price. Otherwise the amounts
 * are the Suppliers' prices, and the fees are listed under them.
 */
export function invoiceLines(
  booking: any,
  total: number,
  forCustomer: boolean,
): InvoiceLines {
  const rows = KINDS.flatMap(([list, item, fallback]) =>
    (booking[list] ?? [])
      .filter((tx: any) => !OFF.includes(tx.status))
      .map((tx: any) => ({ tx, label: tx[item]?.name || fallback })),
  );
  const full = rows.map(({ tx }) =>
    [
      tx.agreedPrice,
      tx.commissionAmount,
      tx.platformFeeAmount,
      tx.processingFeeAmount,
    ].reduce((sum, part) => (part == null ? NaN : sum + cents(part)), 0),
  );
  const allIncluded =
    forCustomer &&
    rows.length > 0 &&
    full.reduce((a, b) => a + b, 0) === cents(total);
  return {
    allIncluded,
    lines: rows.map(({ tx, label }, i) => ({
      label,
      amount: allIncluded ? full[i] / 100 : Number(tx.agreedPrice),
    })),
  };
}
