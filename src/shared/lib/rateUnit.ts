const RATE_UNITS: Record<string, string> = {
  hourly: "hr",
  daily: "day",
  nightly: "night",
  weekly: "week",
  monthly: "month",
  yearly: "year",
  // Charged once, however long the booking is.
  one_time: "booking",
  // One price for the booking, whatever the quantity (api#859).
  flat: "booking",
};

/**
 * A listing's stored `billingRate` as the unit after its price ("/ day",
 * "/ hr"). Every price reads it from here, so a list, the listing's page and
 * the booking page always agree. A missing or unknown rate is "day".
 */
export function rateUnit(billingRate?: string | null): string {
  return (billingRate && RATE_UNITS[billingRate]) || "day";
}

const PERIODS: Record<string, string> = {
  hourly: "hour",
  daily: "day",
  nightly: "night",
  weekly: "week",
  monthly: "month",
  yearly: "year",
  one_time: "booking",
  flat: "booking",
};

/** What a quote charges for: "3 hours", or "1 booking" for a one-time rate. */
export function chargedPeriods(periods: number, billingRate: string): string {
  const word = PERIODS[billingRate] ?? "day";
  return `${periods} ${word}${periods === 1 ? "" : "s"}`;
}
