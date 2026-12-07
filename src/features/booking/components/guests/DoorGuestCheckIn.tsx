"use client";

import { useEffect, useRef, useState } from "react";
import { HostGuestList } from "./HostGuestList";
import { guestListState } from "@/features/booking/lib/guests";
import {
  guestCheckInMessage,
  guestListLoadMessage,
} from "@/features/booking/lib/doorErrors";
import {
  useBookingDetail,
  useCheckInGuest,
} from "@/features/booking/hooks/useBookingGuests";

/** The element the guest camera scanner draws into; apart from the booking's. */
const GUEST_READER_ID = "qr-reader-guest";

type Tone = "success" | "warning" | "error";

const TONE_CLASS: Record<Tone, string> = {
  success: "border-emerald-500/30 bg-emerald-500/10 text-emerald-400",
  warning: "border-amber-500/30 bg-amber-500/10 text-amber-400",
  error: "border-rose-500/30 bg-rose-500/10 text-rose-400",
};

/**
 * A booking's guests for the door team, under the scanner once the booking's
 * code was accepted: name, answer, and checked in or not. Each guest is checked
 * in with their own code, typed or scanned here; the names can't be tapped.
 * Shows only what `GET /bookings/:id` gives the door team (names on a closed
 * list, never emails or phone numbers).
 */
export function DoorGuestCheckIn({ bookingId }: { bookingId: string }) {
  const booking = useBookingDetail(bookingId);
  const checkIn = useCheckInGuest(bookingId);
  const [code, setCode] = useState("");
  const [scanning, setScanning] = useState(false);
  const [feedback, setFeedback] = useState<{ tone: Tone; text: string } | null>(
    null,
  );

  const submit = (raw: string) => {
    const ticketCode = raw.trim();
    if (!ticketCode || checkIn.isPending) return;
    setFeedback(null);
    checkIn.mutate(ticketCode, {
      onSuccess: (guest) => {
        setCode("");
        const name =
          `${guest?.firstName ?? ""} ${guest?.lastName ?? ""}`.trim() ||
          "The guest";
        setFeedback(
          guest?.bookingId && guest.bookingId !== bookingId
            ? {
                tone: "warning",
                text: `${name} is checked in. They're on a different booking.`,
              }
            : { tone: "success", text: `${name} is checked in.` },
        );
      },
      onError: (err) => {
        const text = guestCheckInMessage(err);
        setFeedback({
          tone: /already checked in/i.test(text) ? "warning" : "error",
          text,
        });
      },
    });
  };

  // The camera calls back long after this render; it must use the latest one.
  const submitRef = useRef(submit);
  submitRef.current = submit;

  useEffect(() => {
    if (!scanning) return;
    let cancelled = false;
    let done = false;
    let scanner: { clear: () => Promise<void> } | null = null;

    (async () => {
      const { Html5QrcodeScanner } = await import("html5-qrcode");
      if (cancelled) return;
      const s = new Html5QrcodeScanner(
        GUEST_READER_ID,
        { fps: 10, qrbox: { width: 250, height: 250 } },
        false,
      );
      scanner = s;
      s.render(
        (text) => {
          if (done) return;
          done = true;
          setScanning(false);
          submitRef.current(text);
        },
        () => {},
      );
    })().catch(() => {
      setScanning(false);
      setFeedback({
        tone: "error",
        text: "The camera isn't available. Type the guest's code instead.",
      });
    });

    return () => {
      cancelled = true;
      scanner?.clear().catch(() => {});
    };
  }, [scanning]);

  if (booking.isPending) {
    return <p className="text-sm text-text-muted">Loading the guest list…</p>;
  }
  if (booking.isError || !booking.data) {
    return (
      <div className="flex items-center gap-3 text-sm text-text-muted">
        <span>{guestListLoadMessage(booking.error)}</span>
        <button
          type="button"
          onClick={() => void booking.refetch()}
          className="font-bold text-white underline-offset-2 hover:underline"
        >
          Try again
        </button>
      </div>
    );
  }

  // No userId: whatever the API returned is the door team's view.
  const list = guestListState(booking.data, null);
  const canCheckInGuests = list.locked && list.guests.length > 0;

  return (
    <section
      aria-labelledby="door-guests-title"
      className="mt-2 space-y-4 border-t border-white/10 pt-5 text-left"
    >
      <h3
        id="door-guests-title"
        className="text-sm font-black uppercase tracking-wider text-white"
      >
        Guests on this booking
      </h3>

      <HostGuestList
        guests={list.guests}
        count={list.count}
        capacity={list.capacity}
        locked={list.locked}
        door
      />

      {canCheckInGuests && (
        <div className="space-y-3">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              submit(code);
            }}
            className="space-y-2"
          >
            <label
              htmlFor="door-guest-code"
              className="text-xs font-bold text-white/60"
            >
              Guest code
            </label>
            <div className="flex gap-2">
              <input
                id="door-guest-code"
                type="text"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="Scan or type the guest's own code"
                autoComplete="off"
                className="min-w-0 flex-1 rounded-2xl border border-white/10 bg-white/5 px-4 py-3 font-mono text-sm text-white placeholder:text-white/30 focus:border-accent focus:outline-none"
              />
              <button
                type="submit"
                disabled={!code.trim() || checkIn.isPending}
                className="shrink-0 rounded-2xl bg-accent px-4 py-3 text-xs font-black text-black transition-all hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
              >
                {checkIn.isPending ? "Checking…" : "Check in guest"}
              </button>
            </div>
          </form>

          {scanning ? (
            <div className="space-y-3">
              <div
                id={GUEST_READER_ID}
                className="w-full overflow-hidden rounded-2xl [&_video]:rounded-xl"
              />
              <button
                type="button"
                onClick={() => setScanning(false)}
                className="w-full rounded-full border border-white/10 py-2.5 text-xs font-bold text-white/60 transition-all hover:border-white/30 hover:text-white"
              >
                Cancel camera
              </button>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                setFeedback(null);
                setScanning(true);
              }}
              disabled={checkIn.isPending}
              className="flex w-full items-center justify-center gap-2 rounded-full border border-white/20 py-2.5 text-xs font-bold text-white transition-all hover:bg-white/10 disabled:opacity-40"
            >
              <span aria-hidden className="material-symbols-outlined text-[16px]">
                qr_code_scanner
              </span>
              Scan guest code
            </button>
          )}
        </div>
      )}

      <div role="status" aria-live="polite">
        {feedback && (
          <p
            className={`rounded-2xl border px-4 py-3 text-sm font-semibold ${TONE_CLASS[feedback.tone]}`}
          >
            {feedback.text}
          </p>
        )}
      </div>
    </section>
  );
}

export default DoorGuestCheckIn;
