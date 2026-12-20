"use client";

import * as React from "react";
import { AddGuestDialog } from "./AddGuestDialog";
import { emailsOf } from "@/features/booking/lib/guests";
import type {
  BookingGuest,
  GuestInput,
} from "@/features/booking/types/booking.types";

export interface GuestListProps {
  guests: Array<GuestInput | BookingGuest>;
  /** How many guests the list may hold. */
  capacity: number;
  /** How many are on it, when the viewer can't see them all. */
  count?: number;
  /** Shows add and remove: only for the citizen who booked, list open. */
  canEdit: boolean;
  /** Shows remove; `canEdit` unless told otherwise. */
  canRemove?: boolean;
  /** The list was closed. */
  locked?: boolean;
  /** Resolves null when added, else what to say ("" for a general message). */
  onAdd: (guest: GuestInput) => Promise<string | null>;
  onRemove: (index: number) => void;
  /** Guests whose removal is under way. */
  isRemoving?: (guest: GuestInput | BookingGuest) => boolean;
  /** Shown above the rows, e.g. that some guests aren't saved yet. */
  notice?: React.ReactNode;
  /** What to say about a closed list, in place of the general note. */
  lockedNote?: string;
  /** Shown under the rows, e.g. closing or reopening the list. */
  footer?: React.ReactNode;
  /**
   * Each guest's answer to their invitation, and a new link for one who was
   * invited (app#456): for the citizen who booked, once anyone was invited.
   * Without `onResend` only the answers show.
   */
  invitations?: {
    onResend?: (guest: BookingGuest) => void;
    isResending: (guest: BookingGuest) => boolean;
  };
}

/** What a guest answered, as the citizen who booked reads it. */
export function invitationState(guest: BookingGuest): {
  label: string;
  tone: "going" | "no" | "waiting" | "none";
} {
  // A yes with no account yet: not told to be coming, and no stamp, until
  // they sign up (api#651).
  if (guest.inviteStatus === "accepted" && guest.userId === null)
    return { label: "Said yes, not signed up", tone: "waiting" };
  if (guest.inviteStatus === "accepted")
    return { label: "Going", tone: "going" };
  if (guest.inviteStatus === "declined")
    return { label: "Can't make it", tone: "no" };
  if (guest.invitedAt) return { label: "No answer yet", tone: "waiting" };
  return { label: "Not invited yet", tone: "none" };
}

const TONE_CLASS: Record<ReturnType<typeof invitationState>["tone"], string> = {
  going: "bg-accent/15 text-accent",
  no: "bg-white/5 text-white/60",
  waiting: "bg-periwinkle/15 text-periwinkle",
  none: "bg-white/5 text-white/45",
};

/** The letters in a guest's circle. */
export function initials({ firstName, lastName }: GuestInput | BookingGuest) {
  const first = (s: string) => (s.trim() ? [...s.trim()][0].toUpperCase() : "");
  return `${first(firstName)}${first(lastName)}`;
}

/** A booking's guest list, while booking or from the booked event. */
export function GuestList({
  guests,
  capacity,
  count,
  canEdit,
  canRemove = canEdit,
  locked = false,
  onAdd,
  onRemove,
  isRemoving,
  notice,
  lockedNote = "The guest list is closed, so nobody can be added or removed.",
  footer,
  invitations,
}: GuestListProps) {
  const [adding, setAdding] = React.useState(false);
  const total = count ?? guests.length;
  const room = Math.max(0, capacity - total);

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between gap-3">
        <p className="text-[10px] text-white/40 uppercase tracking-wider font-bold">
          {total} of {capacity} {capacity === 1 ? "guest" : "guests"}
        </p>
        {canEdit && room > 0 && (
          <button
            type="button"
            onClick={() => setAdding(true)}
            className="flex items-center gap-1 min-h-11 rounded-xl border border-white/15 px-4 text-sm font-bold text-white hover:bg-white/5"
          >
            <span aria-hidden className="material-symbols-outlined text-[16px]">
              person_add
            </span>
            Add guest
          </button>
        )}
      </div>

      {notice}

      {locked && <p className="text-xs text-text-muted">{lockedNote}</p>}
      {canEdit && room === 0 && capacity > 0 && (
        <p className="text-xs text-text-muted">
          The list is full: {capacity} {capacity === 1 ? "guest" : "guests"}{" "}
          booked.
        </p>
      )}

      {guests.length === 0 ? (
        <p className="text-sm text-text-muted">No guests on the list yet.</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {guests.map((guest, i) => {
            const name = `${guest.firstName} ${guest.lastName}`.trim();
            const removing = isRemoving?.(guest) ?? false;
            return (
              <li
                key={("id" in guest && guest.id) || `${i}-${name}`}
                className="flex items-center gap-3 py-2.5"
              >
                <span
                  aria-hidden
                  className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-xs font-bold text-accent"
                >
                  {initials(guest)}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-white">
                    {name}
                  </p>
                  {guest.email && (
                    <p className="truncate text-xs text-text-muted">
                      {guest.email}
                    </p>
                  )}
                </div>
                {invitations && "id" in guest && guest.id && (
                  <InvitationCell
                    guest={guest}
                    name={name}
                    onResend={invitations.onResend}
                    resending={invitations.isResending(guest)}
                  />
                )}
                {canRemove && (
                  <button
                    type="button"
                    aria-label={`Remove ${name}`}
                    disabled={removing}
                    onClick={() => onRemove(i)}
                    className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg text-white/50 hover:bg-white/5 hover:text-red-400 disabled:opacity-40"
                  >
                    <span
                      aria-hidden
                      className="material-symbols-outlined text-[18px]"
                    >
                      {removing ? "hourglass_empty" : "close"}
                    </span>
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {footer}

      <AddGuestDialog
        open={adding}
        onOpenChange={setAdding}
        roomFor={room}
        takenEmails={emailsOf(guests)}
        onAdd={onAdd}
      />
    </div>
  );
}

/** A guest's answer, and "Resend" once they were invited. */
function InvitationCell({
  guest,
  name,
  onResend,
  resending,
}: {
  guest: BookingGuest;
  name: string;
  onResend?: (guest: BookingGuest) => void;
  resending: boolean;
}) {
  const state = invitationState(guest);
  return (
    <div className="flex shrink-0 flex-col items-end sm:flex-row sm:items-center sm:gap-2">
      <span
        className={`rounded-full px-2.5 py-1 text-[11px] font-bold ${TONE_CLASS[state.tone]}`}
      >
        {state.label}
      </span>
      {onResend && guest.invitedAt && guest.inviteStatus !== "accepted" && (
        <button
          type="button"
          aria-label={`Send ${name} a new invitation link`}
          disabled={resending}
          onClick={() => onResend(guest)}
          className="min-h-11 rounded-lg px-2 text-xs font-bold text-white/60 hover:bg-white/5 hover:text-white disabled:opacity-40"
        >
          {resending ? "Sending…" : "Resend"}
        </button>
      )}
    </div>
  );
}

export default GuestList;
