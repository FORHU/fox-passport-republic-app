"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";

import { cn } from "@/shared/lib/utils";
import {
  formatDay,
  supplierDeclineReasonLabel,
} from "@/shared/lib/eventEdit";
import {
  SUPPLIER_DECLINE_NOTE_MAX,
  SUPPLIER_DECLINE_REASONS,
  type SupplierDeclineReason,
  type SupplierKind,
} from "@/shared/types/eventEdit";

export interface SupplierDeclineValue {
  reason: SupplierDeclineReason;
  /** Trimmed; empty when none was written. */
  note: string;
  /** Whether to block the event's day on the venue's calendar too. */
  blockDay: boolean;
}

interface SupplierDeclineDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The listing being declined: "Why can't {name} host this?". */
  name: string;
  kind: SupplierKind;
  eventName: string;
  /** The event's start (ISO), if known. */
  eventDate?: string | null;
  /** What happens next, e.g. who is told. */
  helper?: React.ReactNode;
  /** Offer "Also block {date} on my calendar" (a venue with a known date). */
  canBlockDay?: boolean;
  confirmLabel?: string;
  /**
   * Runs on Decline. While pending the dialog can't be dismissed; it closes
   * when the promise resolves and stays open if it rejects (the caller shows
   * the error).
   */
  onSubmit: (value: SupplierDeclineValue) => void | Promise<void>;
}

/** Reasons where the day is blocked unless the venue says otherwise. */
const blocksByDefault = (r: SupplierDeclineReason | null) =>
  r === "already_booked" || r === "closed";

/**
 * Asks a venue or Provider why it can't host an event when it declines a
 * request or leaves a booked event (api#476, mobile#513): one of four
 * reasons, a note (required for "Something else"), and for a venue, whether
 * to block the day on its calendar.
 */
export function SupplierDeclineDialog({
  open,
  onOpenChange,
  name,
  kind,
  eventName,
  eventDate,
  helper,
  canBlockDay = false,
  confirmLabel = "Decline",
  onSubmit,
}: SupplierDeclineDialogProps) {
  const [reason, setReason] = React.useState<SupplierDeclineReason | null>(
    null,
  );
  const [note, setNote] = React.useState("");
  // Null until the person ticks or unticks it; until then it follows the reason.
  const [blockChoice, setBlockChoice] = React.useState<boolean | null>(null);
  const [tried, setTried] = React.useState(false);
  const [pending, setPending] = React.useState(false);

  const day = formatDay(eventDate);
  const showBlock = canBlockDay && !!day;
  const blockDay = showBlock && (blockChoice ?? blocksByDefault(reason));
  const trimmed = note.trim();
  const noteMissing = reason === "other" && trimmed.length === 0;

  const submit = async () => {
    setTried(true);
    if (!reason || noteMissing) return;
    setPending(true);
    try {
      await onSubmit({ reason, note: trimmed, blockDay });
      onOpenChange(false);
    } catch {
      // Stay open so they can retry or cancel; onSubmit reports the error.
    } finally {
      setPending(false);
    }
  };

  const noteId = "supplier-decline-note";
  const noteErrorId = "supplier-decline-note-error";

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!pending) onOpenChange(next);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <DialogPrimitive.Content className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed left-1/2 top-1/2 z-50 max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-2xl border border-white/10 bg-surface-raised p-6 shadow-[0_10px_35px_rgba(0,0,0,0.25)] focus:outline-none">
          <DialogPrimitive.Title className="font-display text-lg font-bold text-white">
            Why can&apos;t {name} host this?
          </DialogPrimitive.Title>
          <DialogPrimitive.Description className="mt-1.5 text-sm text-white/50">
            {eventName}
            {day ? ` · ${day}` : ""}
          </DialogPrimitive.Description>

          <fieldset className="mt-5" disabled={pending}>
            <legend className="sr-only">Reason</legend>
            <div className="space-y-2">
              {SUPPLIER_DECLINE_REASONS.map((r) => (
                <label
                  key={r}
                  className={cn(
                    "flex cursor-pointer items-center gap-3 rounded-xl border px-3 py-2.5 text-sm transition-colors",
                    reason === r
                      ? "border-accent/60 bg-accent/10 text-white"
                      : "border-white/10 bg-white/5 text-white/80 hover:bg-white/10",
                  )}
                >
                  <input
                    type="radio"
                    name="supplier-decline-reason"
                    value={r}
                    checked={reason === r}
                    onChange={() => setReason(r)}
                    className="accent-accent"
                  />
                  {supplierDeclineReasonLabel(r, kind)}
                </label>
              ))}
            </div>
            {tried && !reason && (
              <p role="alert" className="mt-2 text-xs text-red-400">
                Pick a reason.
              </p>
            )}

            <label
              htmlFor={noteId}
              className="mt-4 block text-xs font-bold text-white/60"
            >
              Note {reason === "other" ? "(required)" : "(optional)"}
            </label>
            <textarea
              id={noteId}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={SUPPLIER_DECLINE_NOTE_MAX}
              rows={3}
              aria-invalid={tried && noteMissing}
              aria-describedby={tried && noteMissing ? noteErrorId : undefined}
              className="mt-1 w-full resize-none rounded-xl border border-white/10 bg-white/5 px-3 py-2 text-sm text-white placeholder:text-white/30 focus:border-accent/60 focus:outline-none"
              placeholder="Anything the host should know"
            />
            <div className="mt-1 flex justify-between text-xs">
              <span id={noteErrorId} className="text-red-400">
                {tried && noteMissing ? "Add a note for Something else." : ""}
              </span>
              <span className="text-white/40">
                {note.length}/{SUPPLIER_DECLINE_NOTE_MAX}
              </span>
            </div>

            {showBlock && (
              <label className="mt-3 flex cursor-pointer items-center gap-2 text-sm text-white/80">
                <input
                  type="checkbox"
                  checked={blockDay}
                  onChange={(e) => setBlockChoice(e.target.checked)}
                />
                Also block {day} on my calendar
              </label>
            )}
          </fieldset>

          {helper && <p className="mt-4 text-xs text-white/50">{helper}</p>}

          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <DialogPrimitive.Close asChild>
              <button
                type="button"
                disabled={pending}
                className="rounded-xl border border-white/10 bg-white/5 px-5 py-2.5 text-sm font-bold text-white/70 transition-colors hover:bg-white/10 hover:text-white disabled:opacity-50"
              >
                Cancel
              </button>
            </DialogPrimitive.Close>
            <button
              type="button"
              onClick={submit}
              disabled={pending}
              className="flex items-center justify-center gap-2 rounded-xl bg-red-500 px-5 py-2.5 text-sm font-bold text-white transition-all hover:bg-red-600 disabled:opacity-50"
            >
              {pending && (
                <span
                  aria-hidden
                  className="material-symbols-outlined text-[18px] animate-spin"
                >
                  progress_activity
                </span>
              )}
              {confirmLabel}
            </button>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export default SupplierDeclineDialog;
