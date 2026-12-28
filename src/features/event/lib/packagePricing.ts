import { priceError } from "@/shared/lib/limits";

interface PackagePricing {
  billing: "per_day" | "per_event";
  /** As typed; "" when not set. */
  eventPrice: string;
}

/**
 * Why a per-event package can't be saved with this price, or null when it can
 * (api#858). The owner sets the price: it is never worked out for them.
 */
export function eventPriceError({
  billing,
  eventPrice,
}: PackagePricing): string | null {
  if (billing !== "per_event") return null;
  if (!eventPrice.trim() || !(Number(eventPrice) > 0))
    return "Set the price of the whole event for a per-event package.";
  return priceError(eventPrice);
}

/**
 * The pricing fields to save. While the per-event price is missing or invalid
 * nothing is sent, so an auto-save keeps the rest of the form and the package
 * keeps the pricing it had.
 */
export function packagePricingPayload(pricing: PackagePricing) {
  if (pricing.billing !== "per_event") return { billing: pricing.billing };
  if (eventPriceError(pricing)) return {};
  return { billing: pricing.billing, eventPrice: Number(pricing.eventPrice) };
}
