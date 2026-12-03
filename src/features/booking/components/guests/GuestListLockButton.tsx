"use client";

import { toast } from "sonner";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { useConfirm } from "@/shared/components/ui/ConfirmDialog";
import { useSetGuestListLocked } from "@/features/booking/hooks/useBookingGuests";
import { useUnsavedGuestsStore } from "@/features/booking/store/useUnsavedGuestsStore";

/**
 * Closes the guest list so the event's host sees who is coming, or opens it
 * again (mobile#563). Off while some guests picked while booking aren't saved:
 * the host would see a list missing them.
 */
export function GuestListLockButton({
  bookingId,
  locked,
}: {
  bookingId: string;
  locked: boolean;
}) {
  const setLocked = useSetGuestListLocked(bookingId);
  const unsaved = useUnsavedGuestsStore((s) => !!s.entries[bookingId]);
  const { confirm, dialog } = useConfirm();
  const waits = unsaved && !locked;
  const busy = setLocked.isPending;

  const onClick = async () => {
    if (busy || waits) return;
    const ok = await confirm(
      locked
        ? {
            title: "Reopen the guest list?",
            description:
              "You can add and remove guests again. The host won't see the names until you close it.",
            confirmLabel: "Reopen the list",
          }
        : {
            title: "Close the guest list?",
            description:
              "The event's host will see the names on it, but not their emails. You can't add or remove guests while it is closed. You can reopen it until the event starts.",
            confirmLabel: "Close the list",
          },
    );
    if (!ok) return;
    try {
      await setLocked.mutateAsync(!locked);
    } catch (e) {
      toast.error(
        getApiErrorMessage(e, "We couldn't change the guest list. Try again."),
      );
    }
  };

  return (
    <div className="space-y-2 pt-2">
      <button
        type="button"
        onClick={() => void onClick()}
        disabled={busy || waits}
        className="flex w-full items-center justify-center gap-2 rounded-xl border border-white/15 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/5 disabled:cursor-not-allowed disabled:text-text-muted disabled:hover:bg-transparent"
      >
        <span aria-hidden className="material-symbols-outlined text-[18px]">
          {locked ? "lock_open" : "lock"}
        </span>
        {locked ? "Reopen the list" : "Close the list"}
      </button>
      <p className="text-xs text-text-muted">
        {waits
          ? "Save all your guests before you close the list."
          : locked
            ? "The host stops seeing the names until you close it again."
            : "The host sees who is coming once you close it."}
      </p>
      {dialog}
    </div>
  );
}

export default GuestListLockButton;
