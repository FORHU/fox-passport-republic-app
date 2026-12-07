import { useQuery } from "@tanstack/react-query";
import { fetchBookingVisibility } from "@/features/booking/api/bookings";
import { fromResponse } from "@/features/booking/lib/visibility";

/**
 * Who can come to a booking, for the citizen who booked it (api#547). The API
 * answers anyone else with 404, so only ask for your own booking.
 */
export function useBookingVisibility(
  bookingId: string | null | undefined,
  enabled = true,
) {
  return useQuery({
    queryKey: ["user-bookings", "visibility", bookingId ?? ""],
    queryFn: async () => fromResponse(await fetchBookingVisibility(bookingId!)),
    enabled: !!bookingId && enabled,
  });
}
