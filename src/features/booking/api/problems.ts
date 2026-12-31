import api from "@/shared/lib/axios";

export type BookingProblemStatus = "open" | "upheld" | "dismissed";

/** A problem reported on an event, venue or package booking (api#1000). */
export interface BookingProblem {
  id: string;
  bookingId: string;
  details: string;
  status: BookingProblemStatus;
  decision?: string | null;
  decidedAt?: string | null;
  createdAt: string;
}

const path = (bookingId: string) =>
  `/bookings/${encodeURIComponent(bookingId)}/problems`;

/** Null from an API that doesn't take reports yet: nothing is offered then. */
export async function fetchBookingProblems(
  bookingId: string,
): Promise<BookingProblem[] | null> {
  try {
    const resp = await api.get(path(bookingId));
    return resp.data?.data ?? [];
  } catch (e) {
    if ((e as { response?: { status?: number } }).response?.status === 404) {
      return null;
    }
    throw e;
  }
}

export async function reportBookingProblem(
  bookingId: string,
  details: string,
): Promise<BookingProblem> {
  const resp = await api.post(path(bookingId), { details });
  return resp.data?.data;
}
