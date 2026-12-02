import { useMutation, useQueryClient } from "@tanstack/react-query";
import { addGuest, removeGuest } from "@/features/booking/api/bookings";
import type { GuestInput } from "@/features/booking/types/booking.types";

/**
 * The booking page already reads `GET /bookings/:id` (attendees included)
 * under this key, so a change only has to refetch it.
 */
export const bookingDetailKey = (bookingId: string) => [
  "user-bookings",
  "detail",
  bookingId,
];

export function useAddGuest(bookingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (guest: GuestInput) => addGuest(bookingId, guest),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: bookingDetailKey(bookingId) }),
  });
}

export function useRemoveGuest(bookingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attendeeId: string) => removeGuest(attendeeId),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: bookingDetailKey(bookingId) }),
  });
}
