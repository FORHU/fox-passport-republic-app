"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import { cn } from "@/shared/lib/utils";
import {
  MATCH_DECLINE_NOTE_MAX,
  MATCH_DECLINE_REASONS,
  type MatchDeclineReason,
} from "@/features/gamification/lib/matchDeclineReasons";

interface DeclineMatchDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Shown under the title: the package and the item. */
  subtitle?: string;
  /**
   * Sends the decline. While it is pending the dialog can't be dismissed; it
   * closes when it resolves and stays open if it rejects (the error shows).
   */
  onDecline: (reason: MatchDeclineReason, note: string) => Promise<void>;
}

/**
 * Why a Provider declines a package invite (api#447): pick a reason, add a
 * note (required for "Other"). The Event Foxer sees it.
 */
export function DeclineMatchDialog({
  open,
  onOpenChange,
  subtitle,
  onDecline,
}: DeclineMatchDialogProps) {
  const [reason, setReason] = React.useState<MatchDeclineReason | null>(null);
  const [note, setNote] = React.useState("");
  const [pending, setPending] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    if (open) {
      setReason(null);
      setNote("");
      setError(null);
    }
  }, [open]);

  const needsNote = reason === "other" && note.trim().length === 0;
  const canSend = reason !== null && !needsNote && !pending;

  const send = async () => {
    if (!reason || needsNote) return;
    setPending(true);
    setError(null);
    try {
      await onDecline(reason, note.trim());
      onOpenChange(false);
    } catch (e: unknown) {
      const message =
        (e as { response?: { data?: { message?: string } } })?.response?.data
          ?.message ?? "Couldn't send your answer. Try again.";
      setError(message);
    } finally {
      setPending(false);
    }
  };

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <DialogPrimitive.Content className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed left-1/2 top-1/2 z-50 max-h-[90vh] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-white/10 bg-surface-raised p-6 shadow-[0_10px_35px_rgba(0,0,0,0.25)] focus:outline-none">
          <DialogPrimitive.Title className="font-display text-lg font-bold text-white">
            Why not join this package?
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1.5 text-sm text-white/50">
            {subtitle ?? "The Event Foxer sees your reason."}
          </DialogPrimitive.Description>

          <fieldset className="mt-5 flex flex-col gap-2">
            <legend className="sr-only">Reason</legend>
            {MATCH_DECLINE_REASONS.map((r) => {
              const selected = reason === r.value;
              return (
                <label
                  key={r.value}
                  className={cn(
                    "flex min-h-[44px] cursor-pointer items-center gap-3 rounded-2xl border px-4 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent/50",
                    selected
                      ? "border-accent/50 bg-accent/10 text-white"
                      : "border-white/10 bg-white/5 text-white/70 hover:border-white/20 hover:text-white",
                  )}
                >
                  {/* The native radio stays for keyboard and screen readers;
                      the dot drawn beside it follows the theme. */}
                  <input
                    type="radio"
                    name="match-decline-reason"
                    value={r.value}
                    checked={selected}
                    onChange={() => setReason(r.value)}
                    className="sr-only"
                  />
                  <span
                    aria-hidden
                    className={cn(
                      "flex h-4 w-4 shrink-0 items-center justify-center rounded-full border transition-colors",
                      selected ? "border-accent" : "border-white/30",
                    )}
                  >
                    {selected && (
                      <span className="h-2 w-2 rounded-full bg-accent" />
                    )}
                  </span>
                  {r.label}
                </label>
              );
            })}
          </fieldset>

          <label
            htmlFor="match-decline-note"
            className="mt-5 block text-[10px] font-black uppercase tracking-widest text-white/40"
          >
            Note{" "}
            <span className="normal-case tracking-normal font-bold text-white/30">
              (optional, required for Other)
            </span>
          </label>
          <textarea
            id="match-decline-note"
            rows={2}
            maxLength={MATCH_DECLINE_NOTE_MAX}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            aria-invalid={needsNote}
            aria-describedby={
              needsNote ? "match-decline-note-error" : undefined
            }
            className="mt-2 w-full resize-none rounded-2xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white placeholder:text-white/30 focus:border-accent/50 focus:outline-none"
          />
          {needsNote && (
            <p
              id="match-decline-note-error"
              className="mt-1 text-xs text-red-400"
            >
              Add a note for Other.
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-sm text-red-400">
              {error}
            </p>
          )}

          <div className="mt-6 flex gap-3">
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                disabled={pending}
                className="flex-1 cursor-pointer rounded-2xl border border-white/10 bg-white/5 py-3 text-sm font-bold text-white/60 transition-all hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                Back
              </button>
            </DialogPrimitive.Close>
            <button
              type="button"
              onClick={send}
              disabled={!canSend}
              className="flex flex-1 cursor-pointer items-center justify-center gap-2 rounded-2xl bg-red-500 py-3 text-sm font-bold text-white transition-all hover:bg-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
              Decline request
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}
