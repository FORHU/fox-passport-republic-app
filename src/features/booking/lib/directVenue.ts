interface VenueBooking {
  event?: { templateId?: string | null } | null;
  venueTransactions?: { commissionPct?: unknown }[] | null;
  assetTransactions?: unknown[] | null;
  serviceTransactions?: unknown[] | null;
}

/**
 * A venue booked on its own: one venue and nothing else. A package or an Event
 * Foxer's quotation with only a venue looks alike, but is priced per line, so
 * it can take more items and can't use the venue's own change request. Same
 * rule as the API's booking-edit-request service.
 */
export function isVenueBookedDirectly(booking: VenueBooking): boolean {
  const venues = booking.venueTransactions ?? [];
  return (
    venues.length === 1 &&
    !booking.assetTransactions?.length &&
    !booking.serviceTransactions?.length &&
    !booking.event?.templateId &&
    venues[0].commissionPct == null
  );
}
