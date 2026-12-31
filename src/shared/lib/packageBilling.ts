/**
 * How a package's price is charged, as the words beside it (api#858):
 * "per event" for one price for the whole event, otherwise "per day", which
 * is how every package was priced before and what an older API means.
 */
export function packageBillingLabel(billing?: string | null): string {
  return billing === "per_event" ? "per event" : "per day";
}
