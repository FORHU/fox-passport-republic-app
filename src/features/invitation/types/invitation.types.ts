/**
 * A guest's invitation as `GET /invitations/:token` returns it (api#569,
 * api#570). Never other guests, contact details or the payment; the
 * address only once the guest has accepted.
 */
export type InvitationStatus = "pending" | "accepted" | "declined";

export type InvitationAnswer = "accepted" | "declined";

export type EventCategory =
  "corporate" | "birthday" | "wedding" | "social" | "other";

export interface Invitation {
  event: {
    name: string | null;
    startAt: string;
    city: string | null;
    placeName: string | null;
    /** The event's photo, or null: then its category's band. */
    photoUrl: string | null;
    category: EventCategory | null;
  };
  hostFirstName: string | null;
  hostPhotoUrl: string | null;
  guestFirstName: string;
  status: InvitationStatus;
  invitedAt: string | null;
  respondedAt: string | null;
  eventCancelled: boolean;
  /** An account holds this invitation: the guest's pass is in the app. */
  hasAccount: boolean;
  /** While no account holds it, the invited email, masked. */
  inviteEmail: string | null;
  /** Only once accepted. */
  address: string | null;
}

/** Why an invitation can't be shown. */
export type InvitationProblem = "not_found" | "closed" | "unknown";
