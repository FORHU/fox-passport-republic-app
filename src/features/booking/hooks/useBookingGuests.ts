import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  addGuest,
  decideInvitationClaim,
  fetchBookingById,
  fetchInvitationClaims,
  removeGuest,
  resendInvitation,
  setGuestListLocked,
} from "@/features/booking/api/bookings";
import type {
  GuestInput,
  InvitationClaimDecision,
} from "@/features/booking/types/booking.types";
import { pollWhileVisible } from "@/shared/lib/realtime";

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

/**
 * Requests waiting for the citizen who booked. Read again while the page is
 * open: they come from other people. Under the booking's key, so a change to
 * the guests reads them again too.
 */
export function useInvitationClaims(bookingId: string) {
  return useQuery({
    queryKey: [...bookingDetailKey(bookingId), "claims"],
    queryFn: () => fetchInvitationClaims(bookingId),
    refetchOnWindowFocus: true,
    refetchInterval: pollWhileVisible,
  });
}

export function useDecideInvitationClaim(bookingId: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      id,
      decision,
    }: {
      id: string;
      decision: InvitationClaimDecision;
    }) => decideInvitationClaim(id, decision),
    // Also after a refusal: the request was answered or is over.
    onSettled: () =>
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
