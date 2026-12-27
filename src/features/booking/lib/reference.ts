// Ported from mobile `shortReference` (lib/features/booking/domain/
// booking_models.dart), so a guest reading a reference out gets the same text
// from the website and the app. Display only: links and API calls keep the id.

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * A booking reference short enough to read out: a UUID becomes `#` and its
 * first eight characters in capitals; anything else (a ticket code) is kept.
 */
export function shortBookingReference(reference: string): string {
  const value = reference.trim();
  if (!UUID.test(value)) return value;
  return `#${value.slice(0, 8).toUpperCase()}`;
}
