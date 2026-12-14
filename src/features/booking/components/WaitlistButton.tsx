"use client";

import React from "react";
import { toast } from "sonner";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { useWaitlistChange, useWaitlistStatus } from "../hooks/useWaitlist";

export interface WaitlistButtonProps {
  templateId: string;
  onJoined?: () => void;
}

export default function WaitlistButton({
  templateId,
  onJoined,
}: WaitlistButtonProps) {
  const { isAuthenticated, user, openLogin } = useAuthStore();
  const status = useWaitlistStatus(templateId);
  const change = useWaitlistChange(templateId);
  const primary =
    "w-full rounded-xl bg-accent px-4 py-3 font-bold text-black disabled:opacity-60";

  if (!isAuthenticated) {
    return (
      <button type="button" className={primary} onClick={() => openLogin()}>
        Sign in to join the waitlist
      </button>
    );
  }
  if (!user?.id || status.isPending) {
    return (
      <p role="status" className="py-4 text-center">
        Checking waitlist membership…
      </p>
    );
  }
  const membership = status.data;
  if (
    status.isError ||
    !membership ||
    (membership.isOnWaitlist && !membership.entryId)
  ) {
    return (
      <div className="space-y-3 text-center">
        <p role="alert">We couldn’t check your waitlist status.</p>
        <button
          type="button"
          className={primary}
          disabled={status.isFetching}
          onClick={() => void status.refetch()}
        >
          Try again
        </button>
      </div>
    );
  }

  const joined = membership.isOnWaitlist;
  const busy = change.isPending || status.isFetching;
  const submit = () => {
    if (busy) return;
    change.mutate(joined ? membership.entryId : null, {
      onSuccess: () => {
        toast.success(
          joined ? "You left the waitlist." : "You joined the waitlist.",
        );
        if (!joined) onJoined?.();
      },
    });
  };

  return (
    <div className="space-y-3 text-center">
      <p role="status" className="text-sm font-semibold">
        {joined ? "You’re on the waitlist." : "You’re not on the waitlist."}
      </p>
      <p className="text-sm text-text-muted">
        Joining won’t reserve a spot or charge you. If space opens up, you’ll
        still need to book and pay.
      </p>
      {change.isError && (
        <p role="alert">
          We couldn’t update your membership. Check your status and try again.
        </p>
      )}
      <button
        type="button"
        onClick={submit}
        disabled={busy}
        className={
          joined
            ? "w-full rounded-xl border border-white/30 py-3 font-bold text-white disabled:opacity-60"
            : primary
        }
      >
        {change.isPending
          ? joined
            ? "Leaving…"
            : "Joining…"
          : joined
            ? "Leave Waitlist"
            : "Join Waitlist"}
      </button>
    </div>
  );
}
