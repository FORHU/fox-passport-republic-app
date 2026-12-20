import api from "@/shared/lib/axios";
import type {
  InvitedPage,
  InvitedWhen,
} from "@/features/booking/types/invitedEvent";

/**
 * The events this person is a guest at (api#844). An API that doesn't have the
 * endpoint yet answers 404, which reads as none: the section stays out.
 */
export async function fetchInvitedEvents(
  when: InvitedWhen,
  page: number,
  limit = 10,
): Promise<InvitedPage> {
  try {
    const resp = await api.get("/bookings/invited", {
      params: { when, page, limit },
    });
    const events = Array.isArray(resp.data?.data) ? resp.data.data : [];
    return {
      events,
      page,
      total: resp.data?.pagination?.total ?? events.length,
      totalPages: resp.data?.pagination?.totalPages ?? 1,
    };
  } catch (e) {
    if ((e as { response?: { status?: number } }).response?.status === 404) {
      return { events: [], page, total: 0, totalPages: 1 };
    }
    throw e;
  }
}

/** A guest's yes or no, from their own account. */
export async function answerInvitation(
  attendeeId: string,
  status: "accepted" | "declined",
): Promise<void> {
  await api.patch(`/bookings/attendees/${attendeeId}/respond`, { status });
}
