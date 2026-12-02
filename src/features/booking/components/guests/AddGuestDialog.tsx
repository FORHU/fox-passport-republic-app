"use client";

import * as React from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { TextField } from "@/shared/components/ui/TextField";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { validateGuest, type GuestErrors } from "@/features/booking/lib/guests";
import type { GuestInput } from "@/features/booking/types/booking.types";

const EMPTY: GuestInput = { firstName: "", lastName: "", email: "" };

export interface AddGuestDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** How many more guests fit, as the dialog opens. */
  roomFor: number;
  /** Emails already on the list, as the dialog opens. */
  takenEmails: string[];
  /**
   * Adds the guest. Resolves null when it worked, else what to say ("" for
   * the general message); the dialog then stays open with what was typed.
   */
  onAdd: (guest: GuestInput) => Promise<string | null>;
}

/** Asks for a guest's name and, optionally, their email (mobile#559). */
export function AddGuestDialog({
  open,
  onOpenChange,
  roomFor,
  takenEmails,
  onAdd,
}: AddGuestDialogProps) {
  const [form, setForm] = React.useState<GuestInput>(EMPTY);
  const [errors, setErrors] = React.useState<GuestErrors>({});
  const [failure, setFailure] = React.useState<string | null>(null);
  const [busy, setBusy] = React.useState(false);
  // What this dialog added since it opened counts against the list too.
  const [addedCount, setAddedCount] = React.useState(0);
  const [addedEmails, setAddedEmails] = React.useState<string[]>([]);
  const firstRef = React.useRef<HTMLInputElement>(null);

  React.useEffect(() => {
    if (!open) return;
    setForm(EMPTY);
    setErrors({});
    setFailure(null);
    setBusy(false);
    setAddedCount(0);
    setAddedEmails([]);
  }, [open]);

  const left = roomFor - addedCount;

  const submit = async (another: boolean) => {
    if (busy) return;
    const found = validateGuest(form, [...takenEmails, ...addedEmails]);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    setBusy(true);
    setFailure(null);
    const failed = await onAdd(form);
    if (failed !== null) {
      setBusy(false);
      setFailure(failed || "Couldn't add this guest. Try again.");
      return;
    }
    const mail = form.email?.trim().toLowerCase();
    if (mail) setAddedEmails((a) => [...a, mail]);
    setAddedCount((n) => n + 1);
    if (!another || left - 1 <= 0) {
      onOpenChange(false);
      return;
    }
    setForm(EMPTY);
    setErrors({});
    setBusy(false);
    firstRef.current?.focus();
  };

  const set =
    (field: keyof GuestInput) => (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm((f) => ({ ...f, [field]: e.target.value }));

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        if (!busy) onOpenChange(next);
      }}
    >
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 fixed inset-0 z-50 bg-black/60 backdrop-blur-sm" />
        <DialogPrimitive.Content
          aria-describedby={undefined}
          className="data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 fixed left-1/2 top-1/2 z-50 w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 rounded-2xl border border-white/10 bg-surface-raised p-6 shadow-[0_10px_35px_rgba(0,0,0,0.25)] focus:outline-none"
        >
          <DialogPrimitive.Title className="font-display text-lg font-bold text-white mb-4">
            Add a guest
          </DialogPrimitive.Title>
          <form
            noValidate
            onSubmit={(e) => {
              e.preventDefault();
              void submit(false);
            }}
            className="space-y-3"
          >
            <TextField
              ref={firstRef}
              label="First name"
              required
              autoFocus
              autoComplete="off"
              value={form.firstName}
              onChange={set("firstName")}
              error={errors.firstName}
              disabled={busy}
            />
            <TextField
              label="Last name"
              required
              autoComplete="off"
              value={form.lastName}
              onChange={set("lastName")}
              error={errors.lastName}
              disabled={busy}
            />
            <TextField
              label="Email (optional)"
              type="email"
              autoComplete="off"
              value={form.email ?? ""}
              onChange={set("email")}
              error={errors.email}
              disabled={busy}
            />
            {failure && <InlineAlert tone="error">{failure}</InlineAlert>}
            <div className="flex flex-col gap-2 pt-2">
              <button
                type="submit"
                disabled={busy}
                className="w-full rounded-xl bg-accent py-3 text-sm font-bold text-black disabled:opacity-60"
              >
                {busy ? "Adding…" : "Add guest"}
              </button>
              {left > 1 && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void submit(true)}
                  className="w-full rounded-xl border border-white/15 py-3 text-sm font-bold text-white hover:bg-white/5 disabled:opacity-60"
                >
                  Add and add another
                </button>
              )}
            </div>
          </form>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export default AddGuestDialog;
