"use client";

import * as React from "react";
import { motion, useReducedMotion } from "motion/react";

type Phase = "sealed" | "breaking" | "opening" | "rising" | "popping" | "open";

/** Where the envelope sits, leaving room for the letter to rise above it. */
const ENVELOPE_TOP = 120;
/** The letter's top inside the envelope, and how far it is pulled up. */
const LETTER_TOP = 40;
const LETTER_RISE = 130;

/**
 * The invitation arrives in an envelope (design 1, picked 2026-12-04): the
 * lime fox seal breaks in two, the flap lifts, the letter is pulled up out
 * of the pocket, then the envelope drops away as the letter pops into the
 * full ticket. One motion signature for the page.
 *
 * `autoPlay` (the guest came from the email's button, decided 2026-12-04):
 * it plays by itself once the page has loaded, and the seal can't be
 * tapped. Otherwise the guest taps the seal. Someone who asked for reduced
 * motion still gets the envelope, opening as a quick fade with nothing
 * moving. `onOpened` runs when the ticket is out.
 */
export function EnvelopeReveal({
  children,
  startOpen,
  autoPlay = false,
  hostFirstName,
  eventName,
  eventDay,
  addressedTo,
  postmark,
  onOpened,
}: {
  children: React.ReactNode;
  startOpen: boolean;
  autoPlay?: boolean;
  hostFirstName: string | null;
  /** What the letter inside says: the event and its day. */
  eventName: string | null;
  eventDay: string;
  /** The guest's first name, written on the envelope. */
  addressedTo?: string;
  /** When and where, in the envelope's corner ("Sat 13 Dec\nMakati"). */
  postmark?: string;
  /** The ticket is out of the envelope (not called when it starts open). */
  onOpened?: () => void;
}) {
  const reduce = useReducedMotion();
  const [phase, setPhase] = React.useState<Phase>(
    startOpen ? "open" : "sealed",
  );
  const timers = React.useRef<ReturnType<typeof setTimeout>[]>([]);
  const opened = React.useRef(startOpen);
  const onOpenedRef = React.useRef(onOpened);
  React.useEffect(() => {
    onOpenedRef.current = onOpened;
  }, [onOpened]);

  React.useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const finish = React.useCallback(() => {
    setPhase("open");
    if (!opened.current) {
      opened.current = true;
      onOpenedRef.current?.();
    }
  }, []);

  const phaseRef = React.useRef(phase);
  React.useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);

  const open = React.useCallback(() => {
    if (phaseRef.current !== "sealed") return;
    // Reduced motion: no seal break, flap or rise; the ticket fades in.
    if (reduce) return finish();
    phaseRef.current = "breaking";
    setPhase("breaking");
    timers.current.push(setTimeout(() => setPhase("opening"), 380));
    timers.current.push(setTimeout(() => setPhase("rising"), 1030));
    timers.current.push(setTimeout(() => setPhase("popping"), 1850));
    timers.current.push(setTimeout(finish, 2550));
  }, [reduce, finish]);

  // Plays by itself a beat after the page has loaded.
  React.useEffect(() => {
    if (!autoPlay || startOpen) return;
    const t = setTimeout(open, 700);
    return () => clearTimeout(t);
  }, [autoPlay, startOpen, open]);

  const skip = () => {
    timers.current.forEach(clearTimeout);
    finish();
  };

  const ticketShown = phase === "popping" || phase === "open";
  const sealIntact = phase === "sealed";
  const flapShut = sealIntact || phase === "breaking";
  const animating =
    phase === "breaking" ||
    phase === "opening" ||
    phase === "rising" ||
    phase === "popping";

  // Everything but the letter falls away while the letter pops into the ticket.
  const drop =
    phase === "popping" ? { y: 280, opacity: 0 } : { y: 0, opacity: 1 };
  const dropTransition = {
    duration: 0.6,
    ease: [0.5, 0, 0.75, 0] as [number, number, number, number],
  };
  const letter =
    phase === "rising"
      ? { y: -LETTER_RISE, scale: 1, opacity: 1 }
      : phase === "popping"
        ? { y: -LETTER_RISE - 20, scale: 1.2, opacity: 0 }
        : { y: 0, scale: 1, opacity: phase === "opening" ? 1 : 0 };

  return (
    <div className="relative">
      {phase !== "open" && (
        <div
          className="relative mx-auto h-[220px] w-[300px]"
          style={{ marginTop: ENVELOPE_TOP }}
        >
          {/* Back of the envelope, behind the letter. */}
          <motion.div
            className="absolute inset-0 z-0 rounded-2xl border border-[#2a2a31] bg-surface"
            animate={drop}
            transition={dropTransition}
          />

          {/* The flap: over everything while shut, behind the letter once open. */}
          <motion.div
            className="absolute left-0 top-0 h-[130px] w-[300px] [perspective:900px]"
            style={{ zIndex: flapShut ? 4 : 1 }}
            animate={drop}
            transition={dropTransition}
            aria-hidden="true"
          >
            <motion.div
              className="h-full w-full origin-top"
              animate={{ rotateX: flapShut ? 0 : 180 }}
              transition={{ duration: 0.65, ease: [0.3, 0.7, 0.2, 1] }}
            >
              <svg width="300" height="130" viewBox="0 0 300 130">
                <path
                  d="M1 8 Q1 1 9 1 L291 1 Q299 1 299 8 L158 122 Q150 128 142 122 Z"
                  fill="#202027"
                  stroke="#2f2f37"
                  strokeWidth="1.5"
                />
              </svg>
            </motion.div>
          </motion.div>

          {/* The letter: inside the envelope, pulled up out of the pocket. */}
          <motion.div
            className="absolute left-5 z-[2] h-[150px] w-[260px] overflow-hidden rounded-xl border border-[#2a2a31] bg-surface-raised shadow-[0_10px_30px_rgba(0,0,0,0.4)]"
            style={{ top: LETTER_TOP }}
            initial={false}
            animate={letter}
            transition={
              phase === "popping"
                ? { duration: 0.45, ease: [0.2, 0.8, 0.2, 1] }
                : { duration: 0.75, ease: [0.25, 0.8, 0.25, 1] }
            }
            aria-hidden="true"
          >
            <div className="flex h-11 items-center bg-accent px-4">
              <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#111114]">
                Admit one
              </span>
            </div>
            <div className="px-4 pt-2.5">
              <p className="truncate font-mono text-[10px] uppercase tracking-[0.2em] text-accent">
                You&apos;re invited
              </p>
              <p className="mt-1 line-clamp-2 font-display text-[17px] font-black leading-tight text-white">
                {eventName ?? "An event"}
              </p>
              <p className="mt-1 text-xs text-white/70">{eventDay}</p>
            </div>
          </motion.div>

          {/* The pocket: in front of the letter, hiding its lower part. */}
          <motion.svg
            width="300"
            height="220"
            viewBox="0 0 300 220"
            className="absolute left-0 top-0 z-[3]"
            animate={drop}
            transition={dropTransition}
            aria-hidden="true"
          >
            <path
              d="M1 32 L150 138 L299 32 L299 206 Q299 219 286 219 L14 219 Q1 219 1 206 Z"
              fill="var(--surface-raised)"
              stroke="#2a2a31"
              strokeWidth="1.5"
            />
          </motion.svg>

          {/* Addressed like a real letter: who it's for, and when and where. */}
          {addressedTo && (
            <motion.div
              className="absolute bottom-5 left-5 z-[4] text-left"
              animate={drop}
              transition={dropTransition}
              aria-hidden="true"
            >
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-white/45">
                For
              </p>
              <p className="font-display text-2xl font-bold italic leading-none text-white">
                {addressedTo}
              </p>
            </motion.div>
          )}
          {postmark && (
            <motion.p
              className="absolute bottom-6 right-5 z-[4] whitespace-pre-line text-right font-mono text-[10px] uppercase leading-relaxed tracking-[0.15em] text-white/45"
              animate={drop}
              transition={dropTransition}
              aria-hidden="true"
            >
              {postmark}
            </motion.p>
          )}

          {/* The seal: tapped by the guest, or not tappable when it plays by itself. */}
          {sealIntact && !autoPlay ? (
            <motion.button
              type="button"
              onClick={open}
              aria-label={`Open the invitation${hostFirstName ? ` from ${hostFirstName}` : ""}`}
              className="absolute left-[118px] top-[84px] z-[5] flex h-16 w-16 items-center justify-center rounded-full bg-accent shadow-[0_6px_20px_rgba(196,232,90,0.25)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white"
              animate={reduce ? { scale: 1 } : { scale: [1, 1.06, 1] }}
              transition={
                reduce
                  ? undefined
                  : { duration: 1.8, repeat: Infinity, ease: "easeInOut" }
              }
            >
              <SealMark />
            </motion.button>
          ) : (
            <div
              aria-hidden="true"
              className="pointer-events-none absolute left-[118px] top-[84px] z-[5] h-16 w-16"
            >
              {/* Two halves: whole while sealed, flying apart when it breaks. */}
              {[-1, 1].map((side) => (
                <motion.div
                  key={side}
                  className="absolute inset-0 flex items-center justify-center rounded-full bg-accent"
                  style={{
                    clipPath:
                      side < 0
                        ? "polygon(0 0, 55% 0, 45% 100%, 0 100%)"
                        : "polygon(55% 0, 100% 0, 100% 100%, 45% 100%)",
                  }}
                  initial={false}
                  animate={
                    sealIntact
                      ? { x: 0, y: 0, rotate: 0, opacity: 1 }
                      : {
                          x: side * 46,
                          y: 70,
                          rotate: side * 38,
                          opacity: 0,
                        }
                  }
                  transition={{ duration: 0.6, ease: [0.4, 0, 0.6, 1] }}
                >
                  <SealMark />
                </motion.div>
              ))}
            </div>
          )}
        </div>
      )}

      {phase === "sealed" && (
        <p className="mt-6 text-center text-[15px] text-white/70">
          {autoPlay ? "Opening your invitation…" : "Tap the seal to open"}
        </p>
      )}

      {animating && (
        <div className="mt-6 flex justify-center">
          <button
            type="button"
            onClick={skip}
            className="h-11 rounded-full border border-white/15 px-5 text-sm font-semibold text-white/70 hover:bg-white/5"
          >
            Skip animation
          </button>
        </div>
      )}

      {ticketShown && (
        <motion.div
          className={phase === "popping" ? "absolute inset-x-0 top-0 z-10" : ""}
          style={{ transformOrigin: "50% 0%" }}
          initial={
            startOpen
              ? false
              : reduce
                ? { opacity: 0 }
                : {
                    // Starts where the letter is, at the letter's size.
                    y: ENVELOPE_TOP + LETTER_TOP - LETTER_RISE,
                    scale: 0.62,
                    opacity: 0,
                  }
          }
          animate={{ y: 0, scale: 1, opacity: 1 }}
          transition={
            reduce
              ? { duration: 0.35 }
              : {
                  y: { type: "spring", bounce: 0.35, duration: 0.7 },
                  scale: { type: "spring", bounce: 0.35, duration: 0.7 },
                  opacity: { duration: 0.2 },
                }
          }
        >
          {children}
        </motion.div>
      )}
    </div>
  );
}

function SealMark() {
  return (
    <svg width="30" height="30" viewBox="0 0 28 28" aria-hidden="true">
      <path d="M7 19 L10.5 8 L14 13 L17.5 8 L21 19 Z" fill="#0a0a0c" />
    </svg>
  );
}
