// When a gear or service booking is over, the same rule as the API's
// itemBookingIsOver (api#894): its end has passed. A service with no end date
// ends when it is scheduled to start.
export function itemBookingEnd(
  type: "service" | "asset",
  booking: { endDate?: string | null; scheduledDate?: string | null },
): Date | null {
  const raw =
    booking.endDate ?? (type === "service" ? booking.scheduledDate : null);
  if (!raw) return null;
  const end = new Date(raw);
  return Number.isNaN(end.getTime()) ? null : end;
}

export function itemBookingIsOver(
  type: "service" | "asset",
  booking: { endDate?: string | null; scheduledDate?: string | null },
  now: Date = new Date(),
): boolean {
  const end = itemBookingEnd(type, booking);
  return !!end && end.getTime() <= now.getTime();
}
