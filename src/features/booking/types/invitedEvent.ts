/** Where a guest stands with an event (`GET /bookings/invited`, api#844). */
export type InvitedState =
  | "invited"
  | "going"
  | "declined"
  | "checked_in"
  | "awaiting_host"
  | "host_declined"
  | "cancelled";

export type InvitedWhen = "upcoming" | "past";

/** An event this person is a guest at. No ids while the host decides. */
export interface InvitedEvent {
  attendeeId: string | null;
  bookingId: string | null;
  /** A newer API may send one this version doesn't know. */
  state: InvitedState | (string & {});
  canAnswer: boolean;
  startAt: string;
  endAt: string;
  event: {
    name: string | null;
    category: string | null;
    photoUrl: string | null;
  };
  place: { name: string | null; city: string | null } | null;
  hostFirstName: string | null;
  respondedAt: string | null;
}

export interface InvitedPage {
  events: InvitedEvent[];
  page: number;
  total: number;
  totalPages: number;
}
