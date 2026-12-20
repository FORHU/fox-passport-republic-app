import type { DoorTeamMember } from "@/shared/components/door-team/door-team.types";

/**
 * A guest's invitation as `GET /invitations/:token` returns it (api#569,
 * api#570). Never other guests, contact details or the payment; the
 * address only once the guest has accepted.
 */
export type InvitationStatus = "pending" | "accepted" | "declined";

/**
 * Why the address is or isn't here (api#840):
 * - `visible`: it is in `address`;
 * - `accept`: it comes with a yes;
 * - `sign_in`: accepted, and the guest's own account has to be signed in;
 * - `link_account`: signed in, but no account holds the invitation yet;
 * - `unavailable`: cancelled, over, or there is none.
 */
export type InvitationAddressStatus =
  "visible" | "accept" | "sign_in" | "link_account" | "unavailable";

/**
 * How the signed-in account stands to the invitation (api#840):
 * - `linked`: it holds it;
 * - `available`: its email was invited, so linking works right away;
 * - `needs_approval`: another email, so the host has to approve it;
 * - `pending`, `declined`: the host was asked, or said no.
 * Null when it can't be linked, or nobody is signed in.
 */
export type AccountLink =
  "linked" | "available" | "needs_approval" | "pending" | "declined";

export interface InvitationAddress {
  /** Missing from an API older than api#840. */
  accountLink?: AccountLink | null;
  address: string | null;
  /** Missing from an API older than api#840. */
  addressStatus?: InvitationAddressStatus;
}

export type InvitationAnswer = "accepted" | "declined";

export type EventCategory =
  "corporate" | "birthday" | "wedding" | "social" | "other";

export interface Invitation extends InvitationAddress {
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
  /** Who runs the door, so the guest knows who may scan them (app#511). */
  doorTeam?: DoorTeamMember[];
}

/** Why an invitation can't be shown. */
export type InvitationProblem = "not_found" | "closed" | "unknown";
