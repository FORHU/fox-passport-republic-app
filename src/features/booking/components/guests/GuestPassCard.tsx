"use client";

import type { ReactNode } from "react";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { useAnswerInvitation } from "@/features/booking/hooks/useInvitedEvents";
import { guestPass, isBeforeStart } from "@/features/booking/lib/guestPass";

const BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm transition-colors disabled:opacity-60";
const YES = `${BUTTON} bg-accent font-extrabold text-black hover:bg-accent-hover`;
const NO = `${BUTTON} border border-white/30 font-bold text-white hover:bg-white/6`;

const WORDS = {
  answer: {
    title: "You're invited",
    body: "Let the host know if you're coming. You can change your answer until the event starts.",
  },
  declined: {
    title: "You can't make it",
    body: "Plans changed? You can still say yes until the event starts.",
  },
  checked_in: {
    title: "You're checked in",
    body: "Enjoy the event.",
  },
  too_late: {
    title: "This event has started",
    body: "It's too late to answer the invitation here. Ask the host if you still want to come.",
  },
  going: {
    title: "You're going",
    body: "Show this QR at the door to be checked in. It's the QR on your profile, not one made for this event: the same code works at every event you go to.",
  },
} as const;

/**
 * The guest's side of an event someone else booked: their answer, then their
 * QR for the door. Never printed: the code opens every door, not just this one.
 */
export function GuestPassCard({
  booking,
  userId,
  qr,
}: {
  booking: Parameters<typeof guestPass>[0] & {
    attendees?: {
      id?: string;
      userId?: string | null;
      inviteStatus?: string | null;
      checkedIn?: boolean;
      joinedAt?: string | null;
    }[];
  };
  userId: string;
  /** Their personal QR, shown only to a guest who is going. */
  qr?: ReactNode;
}) {
  const answer = useAnswerInvitation();
  const entry = booking.attendees?.find((a) => a.userId === userId);
  const pass = guestPass(booking, entry);
  if (!pass || !entry) return null;

  // Someone who joined a public event leaves it there, not by declining.
  const answers = !!entry.id && !entry.joinedAt;
  const give = async (status: "accepted" | "declined") => {
    if (!entry.id || answer.isPending) return;
    try {
      await answer.mutateAsync({ attendeeId: entry.id, status });
      toast.success(
        status === "accepted"
          ? "You're going. Here's your QR for the door."
          : "We told the host you can't make it.",
      );
    } catch (e) {
      toast.error(
        getApiErrorMessage(e, "Couldn't send your answer. Try again."),
      );
    }
  };
  const { title, body } = WORDS[pass];

  return (
    <section
      aria-labelledby="guest-pass-title"
      className="glass-panel mt-6 rounded-3xl p-4 sm:p-8 print:hidden"
    >
      <div className="flex flex-col items-start gap-6 sm:flex-row sm:items-center sm:gap-8">
        {pass === "going" && qr}
        <div className="min-w-0">
          <h2
            id="guest-pass-title"
            className="font-display text-xl font-bold text-white"
          >
            {title}
          </h2>
          <p className="mt-1 max-w-prose text-sm text-white/70">{body}</p>
          {answers && pass === "answer" && (
            <div className="mt-4 flex flex-wrap gap-3">
              <button
                type="button"
                disabled={answer.isPending}
                onClick={() => give("accepted")}
                className={YES}
              >
                I&apos;m going
              </button>
              <button
                type="button"
                disabled={answer.isPending}
                onClick={() => give("declined")}
                className={NO}
              >
                Can&apos;t make it
              </button>
            </div>
          )}
          {answers && isBeforeStart(booking) && pass === "going" && (
            <button
              type="button"
              disabled={answer.isPending}
              onClick={() => give("declined")}
              className={`${NO} mt-4`}
            >
              I can&apos;t make it
            </button>
          )}
          {answers && pass === "declined" && (
            <button
              type="button"
              disabled={answer.isPending}
              onClick={() => give("accepted")}
              className={`${YES} mt-4`}
            >
              I can come after all
            </button>
          )}
        </div>
      </div>
    </section>
  );
}
