"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";

/**
 * Where the ticket is in its opening. `static` is a ticket that was never
 * covered (it shows as it is); the rest is the opening itself: covered,
 * the cover swinging away while the ticket's lines come in, and done.
 */
export type RevealStage = "static" | "sealed" | "opening" | "open";

/** How long the cover takes to swing away. The whole opening is about a second. */
const OPEN_MS = 900;

/**
 * The invitation arrives in a FoxPassport cover (design A, with the lines of
 * the ticket coming in one by one, F; picked 2026-12-07). The ticket is under
 * the cover from the start, so the page has its final height; the cover
 * swings open on its spine and fades, and the ticket's lines rise in behind
 * it (`InvitationTicket`'s `stage`).
 *
 * `autoPlay` (the guest came from the email's button, decided 2026-12-04):
 * it opens by itself once the page has loaded, and the cover can't be tapped
 * to start it. Otherwise the guest taps the cover; tapping again while it
 * opens skips to the end. Someone who asked for reduced motion gets the
 * ticket as soon as they tap, with nothing moving. `onOpened` runs when the
 * cover is gone.
 *
 * Gestalt: figure/ground (one cover, then one ticket on the dark page);
 * common fate (the cover's parts turn together); continuity (the lines rise
 * in reading order, ending on the answer buttons).
 */
export function PassportReveal({
  children,
  startOpen,
  autoPlay = false,
  hostFirstName,
  addressedTo,
  onOpened,
}: {
  /** The ticket, told how far the opening is. */
  children: (stage: RevealStage) => React.ReactNode;
  startOpen: boolean;
  autoPlay?: boolean;
  hostFirstName: string | null;
  /** The guest's first name, printed on the cover. */
  addressedTo?: string;
  /** The cover is gone (not called when it starts open). */
  onOpened?: () => void;
}) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = React.useState<"sealed" | "opening" | "open">(
    startOpen ? "open" : "sealed",
  );
  const phaseRef = React.useRef(phase);
  const timer = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const opened = React.useRef(startOpen);
  const onOpenedRef = React.useRef(onOpened);
  React.useEffect(() => {
    onOpenedRef.current = onOpened;
  }, [onOpened]);
  React.useEffect(
    () => () => {
      if (timer.current) clearTimeout(timer.current);
    },
    [],
  );

  const finish = React.useCallback(() => {
    if (timer.current) clearTimeout(timer.current);
    timer.current = null;
    phaseRef.current = "open";
    setPhase("open");
    if (!opened.current) {
      opened.current = true;
      onOpenedRef.current?.();
    }
  }, []);

  const open = React.useCallback(() => {
    if (phaseRef.current !== "sealed") return;
    // Reduced motion: no turning cover, the ticket is simply there.
    if (reduce) return finish();
    phaseRef.current = "opening";
    setPhase("opening");
    timer.current = setTimeout(finish, OPEN_MS);
  }, [reduce, finish]);

  // Plays by itself a beat after the page has loaded.
  React.useEffect(() => {
    if (!autoPlay || startOpen) return;
    const t = setTimeout(open, 700);
    return () => clearTimeout(t);
  }, [autoPlay, startOpen, open]);

  const stage: RevealStage = phase === "open" && startOpen ? "static" : phase;
  const covered = phase !== "open";
  // Only a sealed cover that doesn't open by itself is a button to tap.
  const tappable = phase === "sealed" && !autoPlay;

  return (
    <div className="relative [perspective:1400px]">
      {/* Under the cover the ticket isn't there for a screen reader or a tap. */}
      <div aria-hidden={covered || undefined} inert={covered}>
        {children(stage)}
      </div>

      {covered && (
        <motion.button
          type="button"
          onClick={phase === "sealed" ? open : finish}
          aria-label={
            tappable
              ? `Open the invitation${hostFirstName ? ` from ${hostFirstName}` : ""}`
              : undefined
          }
          aria-hidden={tappable ? undefined : true}
          tabIndex={tappable ? 0 : -1}
          className="absolute inset-0 z-10 flex cursor-pointer flex-col items-center justify-center gap-3 rounded-2xl border border-[#2a2a31] bg-surface-raised text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
          style={{
            transformOrigin: "left center",
            backfaceVisibility: "hidden",
          }}
          initial={false}
          animate={
            phase === "sealed"
              ? { rotateY: 0, opacity: 1 }
              : { rotateY: [0, -120], opacity: [1, 1, 0] }
          }
          transition={{
            rotateY: { duration: OPEN_MS / 1000, ease: [0.65, 0, 0.35, 1] },
            opacity: {
              duration: OPEN_MS / 1000,
              times: [0, 0.7, 1],
              ease: "linear",
            },
          }}
        >
          <span
            aria-hidden="true"
            className="absolute inset-y-0 left-0 w-3 rounded-l-2xl border-r border-[#2a2a31] bg-surface"
          />
          <img
            src="/foxonlylogo.png"
            alt=""
            className="h-20 w-20 object-contain"
          />
          <span className="font-display text-2xl font-black uppercase tracking-tight">
            FoxPassport
          </span>
          <span className="font-mono text-[11px] uppercase tracking-[0.2em] text-white/55">
            Invitation
          </span>
          {/* At the foot of the cover; on a short screen, where the foot is
              below the fold, right under the title instead. */}
          <span className="absolute inset-x-0 bottom-5 flex flex-col items-center gap-1 font-mono text-[11px] uppercase tracking-[0.2em] text-white/55 [@media(max-height:820px)]:static [@media(max-height:820px)]:mt-4">
            {addressedTo && <span>For {addressedTo}</span>}
            <span className="text-white/70">
              {autoPlay ? "Opening…" : "Tap to open"}
            </span>
          </span>
        </motion.button>
      )}
    </div>
  );
}
