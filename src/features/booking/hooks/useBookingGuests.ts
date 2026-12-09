import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addGuest,
  checkInGuest,
  fetchBookingById,
  removeGuest,
  resendInvitation,
  setGuestListLocked,
} from "@/features/booking/api/bookings";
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

/** Sends one guest a new invitation link (app#456). */
export function useResendInvitation(bookingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (attendeeId: string) => resendInvitation(attendeeId),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: bookingDetailKey(bookingId) }),
  });
}

/** Closes the guest list (`true`) or opens it again (`false`). */
export function useSetGuestListLocked(bookingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (locked: boolean) => setGuestListLocked(bookingId, locked),
    onSuccess: () =>
      qc.invalidateQueries({ queryKey: bookingDetailKey(bookingId) }),
  });
}

/**
 * The door team checks one guest in with the guest's own code. Refetches the
 * booking on screen, and the guest's own booking if the code was for another.
 */
export function useCheckInGuest(bookingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (ticketCode: string) => checkInGuest(ticketCode),
    onSuccess: (guest) => {
      void qc.invalidateQueries({ queryKey: bookingDetailKey(bookingId) });
      if (guest?.bookingId && guest.bookingId !== bookingId) {
        void qc.invalidateQueries({
          queryKey: bookingDetailKey(guest.bookingId),
        });
      }
    },
  });
}

/**
 * A booking as the API gives it to this viewer, under the booking page's key.
 * The event's host gets the guests only once the list is closed.
 */
export function useBookingDetail(bookingId: string | null | undefined) {
  return useQuery({
    queryKey: bookingDetailKey(bookingId ?? ""),
    queryFn: () => fetchBookingById(bookingId!),
    enabled: !!bookingId,
  });
}
