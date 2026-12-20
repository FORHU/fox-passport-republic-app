"use client";

import { toast } from "sonner";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import {
  useDecideInvitationClaim,
  useInvitationClaims,
} from "@/features/booking/hooks/useBookingGuests";
import type {
  InvitationClaim,
  InvitationClaimDecision,
} from "@/features/booking/types/booking.types";

const BUTTON =
  "inline-flex min-h-11 flex-1 items-center justify-center rounded-xl px-4 text-sm font-bold disabled:opacity-60 sm:flex-none";

/**
 * People who opened a guest's invitation with another account and ask to use
 * it (api#840). For the citizen who booked. Nothing is shared until they
 * approve, so the card says what approving gives away.
 */
export function InvitationClaims({ bookingId }: { bookingId: string }) {
  const { data: claims = [] } = useInvitationClaims(bookingId);
  const decide = useDecideInvitationClaim(bookingId);
  if (!claims.length) return null;

  const answer = async (
    claim: InvitationClaim,
    decision: InvitationClaimDecision,
  ) => {
    try {
      await decide.mutateAsync({ id: claim.id, decision });
      toast.success(
        decision === "approved"
          ? `${claim.requester.name} now has ${claim.guestName}'s invitation.`
          : "Declined. The invitation is still open for your guest.",
      );
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Couldn't save that. Try again."));
    }
  };

  return (
    <section aria-label="Invitation requests" className="mb-4 space-y-3">
      {claims.map((claim) => {
        const busy = decide.isPending && decide.variables?.id === claim.id;
        return (
          <div
            key={claim.id}
            className="rounded-2xl border border-white/10 bg-white/5 p-4"
          >
            <h3 className="font-bold text-white">Is this {claim.guestName}?</h3>
            <p className="mt-1 text-sm leading-relaxed text-white/70">
              <strong className="text-white">{claim.requester.name}</strong>
              {claim.requester.email && ` (${claim.requester.email})`} opened
              this invitation with a different email. If you approve, this
              account takes {claim.guestName}&apos;s place and sees the
              event&apos;s address. Not sure? Ask your guest first.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                disabled={decide.isPending}
                onClick={() => void answer(claim, "approved")}
                className={`${BUTTON} bg-accent text-accent-foreground`}
              >
                {busy ? "Saving…" : "Approve"}
              </button>
              <button
                type="button"
                disabled={decide.isPending}
                onClick={() => void answer(claim, "declined")}
                className={`${BUTTON} border border-white/20 text-white`}
              >
                Decline
              </button>
            </div>
          </div>
        );
      })}
    </section>
  );
}
