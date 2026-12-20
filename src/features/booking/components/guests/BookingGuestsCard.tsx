"use client";

import * as React from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { useConfirm } from "@/shared/components/ui/ConfirmDialog";
import { GuestList } from "./GuestList";
import { UnsavedGuestsNotice } from "./UnsavedGuestsNotice";
import { InvitationClaims } from "./InvitationClaims";
import { GuestListLockButton } from "./GuestListLockButton";
import { HostGuestList } from "./HostGuestList";
import { guestListState } from "@/features/booking/lib/guests";
import {
  useAddGuest,
  useRemoveGuest,
  useResendInvitation,
} from "@/features/booking/hooks/useBookingGuests";
import type { BookingGuest } from "@/features/booking/types/booking.types";

type BookingWithGuests = Parameters<typeof guestListState>[0] & {
  id: string;
};

/**
 * The booked event's guest list (mobile#559). The citizen who booked adds and
 * removes guests while the list is open, and closes or reopens it
 * (mobile#563). Anyone else sees what the API gives them: the event's host
 * the names once it is closed, an invited guest their own entry, others how
 * many. The API holds the same rules
 * (api#542, api#551), so this only hides what it would refuse.
 */
export function BookingGuestsCard({
  booking,
  userId,
}: {
  booking: BookingWithGuests;
  userId: string | null | undefined;
}) {
  const list = guestListState(booking, userId);
  const add = useAddGuest(booking.id);
  const remove = useRemoveGuest(booking.id);
  const resend = useResendInvitation(booking.id);
  const [resending, setResending] = React.useState<string | null>(null);
  const { confirm, dialog } = useConfirm();

  const resendInvitation = async (guest: BookingGuest) => {
    if (!guest.id || resending) return;
    setResending(guest.id);
    try {
      await resend.mutateAsync(guest.id);
      toast.success(
        `A new invitation link is on its way to ${guest.firstName}.`,
      );
    } catch (e) {
      toast.error(
        getApiErrorMessage(e, "Couldn't send a new link. Try again."),
      );
    } finally {
      setResending(null);
    }
  };
  // Guests being removed, so a second click doesn't ask twice.
  const [removing, setRemoving] = React.useState<Set<string>>(new Set());

  const removeGuest = async (index: number) => {
    const guest = list.guests[index];
    const id = guest?.id;
    if (!id || removing.has(id)) return;
    const name = `${guest.firstName} ${guest.lastName}`.trim();
    const ok = await confirm({
      title: `Remove ${name}?`,
      description: "They will no longer be on this booking's guest list.",
      confirmLabel: "Remove",
      tone: "danger",
    });
    if (!ok) return;
    setRemoving((s) => new Set(s).add(id));
    try {
      await remove.mutateAsync(id);
    } catch (e) {
      toast.error(
        getApiErrorMessage(e, "Couldn't remove this guest. Try again."),
      );
    } finally {
      setRemoving((s) => {
        const next = new Set(s);
        next.delete(id);
        return next;
      });
    }
  };

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-8 mt-6">
      <div className="flex items-center gap-2 mb-4">
        <span aria-hidden className="material-symbols-outlined text-accent">
          group
        </span>
        <h2 className="text-xl font-display font-bold text-white">
          {list.isMine ? "Your guests" : "Guests"}
        </h2>
      </div>
      {list.isMine && <InvitationClaims bookingId={booking.id} />}
      {list.isMine ? (
        <GuestList
          guests={list.guests}
          capacity={list.capacity}
          count={list.count}
          canEdit={list.canEdit}
          canRemove={list.canRemove}
          locked={list.locked || list.ended}
          onAdd={async (guest) => {
            try {
              await add.mutateAsync(guest);
              return null;
            } catch (e) {
              return getApiErrorMessage(e, "");
            }
          }}
          onRemove={(i) => void removeGuest(i)}
          isRemoving={(g) =>
            !!(g as BookingGuest).id && removing.has((g as BookingGuest).id!)
          }
          notice={<UnsavedGuestsNotice bookingId={booking.id} />}
          invitations={
            list.locked || list.guests.some((g) => g.invitedAt)
              ? {
                  onResend: list.open
                    ? (g) => void resendInvitation(g)
                    : undefined,
                  isResending: (g) => !!g.id && resending === g.id,
                }
              : undefined
          }
          lockedNote={
            list.canLock
              ? "This guest list is closed. The host can see the names."
              : "This guest list is closed and can't be changed."
          }
          footer={
            list.canLock && (list.locked || list.guests.length > 0) ? (
              <GuestListLockButton
                bookingId={booking.id}
                locked={list.locked}
              />
            ) : null
          }
        />
      ) : (
        <HostGuestList
          guests={list.guests}
          count={list.count}
          capacity={list.capacity}
          locked={list.locked}
          ownOnly={list.guests.some((g) => !!g.userId && g.userId === userId)}
        />
      )}
      {dialog}
    </div>
  );
}

export default BookingGuestsCard;
