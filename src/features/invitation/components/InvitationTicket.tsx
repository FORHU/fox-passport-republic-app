import { motion, useReducedMotion } from "motion/react";
import { CategoryIcon } from "./CategoryIcon";
import { Confetti } from "./Confetti";
import type { RevealStage } from "./PassportReveal";
import {
  CATEGORY_BAND,
  formatDay,
  formatStampDay,
  formatTime,
} from "@/features/invitation/lib/invitation";
import type { Invitation } from "@/features/invitation/types/invitation.types";

/** The fox's outline, in the stamp's ink. */
function FoxMark() {
  return (
    <svg viewBox="0 0 64 64" width="20" height="20" aria-hidden="true">
      <path
        d="M8 8l15 11h18L56 8l3 27-19 21H24L5 35z"
        fill="none"
        stroke="currentColor"
        strokeWidth="4"
        strokeLinejoin="round"
      />
      <circle cx="23" cy="35" r="3.2" fill="currentColor" />
      <circle cx="41" cy="35" r="3.2" fill="currentColor" />
      <path d="M28 48h8l-4 5z" fill="currentColor" />
    </svg>
  );
}

const TEAR =
  "radial-gradient(circle at 0 50%, transparent 14px, var(--surface) 14.5px) left / 50.5% 100% no-repeat, radial-gradient(circle at 100% 50%, transparent 14px, var(--surface) 14.5px) right / 50.5% 100% no-repeat";

/**
 * The invitation ticket, design A2 (picked 2026-12-04), the same as the
 * email so the guest recognises it: the event's photo, else its category's
 * band; a tear line with the FoxPassport mark and side notches; the facts.
 *
 * Gestalt: one dark ticket on the page (figure/ground); the facts share one
 * region (common region); the address note sits beside "Where" (proximity);
 * the stamp's colour says the answer (similarity).
 */
export function InvitationTicket({
  invitation,
  stamp,
  celebrate = false,
  stage = "static",
  children,
}: {
  invitation: Invitation;
  /** The answer stamped on the ticket, once given. */
  stamp: "going" | "notGoing" | null;
  /** The guest just said yes: shake as the stamp lands, and confetti. */
  celebrate?: boolean;
  /**
   * How far the cover's opening is (`PassportReveal`). Covered, the lines are
   * hidden; as the cover swings away they rise in one by one, in reading
   * order; the stamp lands once it's gone. A ticket that was never covered
   * (`static`) just shows.
   */
  stage?: RevealStage;
  /** The answer controls or the next step, under the facts. */
  children?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const { event } = invitation;
  const accepted = invitation.status === "accepted";
  const band = CATEGORY_BAND[event.category ?? "other"];
  const where = [event.placeName, event.city].filter(Boolean).join(" · ");
  // The stamp's ink: lime for a yes, grey for a no.
  const ink = stamp === "going" ? "#C6E85A" : "#B4B4BC";
  // Line i of the ticket: hidden under the cover, then in after the cover has
  // started to turn, a beat after the one before it.
  const hidden = stage === "sealed";
  const line = (i: number) => ({
    initial: false as const,
    animate: hidden ? { opacity: 0, y: reduce ? 0 : 8 } : { opacity: 1, y: 0 },
    transition: {
      duration: reduce ? 0 : 0.4,
      delay: stage === "opening" ? 0.3 + i * 0.09 : 0,
    },
  });
  // The stamp and the confetti belong to the moment the cover is gone.
  const stampNow = stage === "static" || stage === "open";

  return (
    // The stamp lands with a small shake of the whole ticket (on a yes just
    // given); confetti flies outside the card, so it isn't clipped.
    <motion.div
      className="relative"
      initial={false}
      animate={
        celebrate && stamp && stampNow && !reduce
          ? { x: [0, -7, 7, -4, 4, 0], rotate: [0, -0.6, 0.6, 0] }
          : { x: 0, rotate: 0 }
      }
      transition={{ duration: 0.45, delay: 0.12 }}
    >
      <div className="relative overflow-hidden rounded-2xl text-white shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        <motion.div {...line(0)}>
          {event.photoUrl ? (
            // A remote, per-event picture; next/image would need every host listed.

            <img
              src={event.photoUrl}
              alt={event.name ?? "Event photo"}
              className="block h-36 w-full object-cover"
            />
          ) : (
            <div
              className={`relative flex h-28 items-center ${stamp ? "justify-start pl-5" : "justify-center"}`}
              style={{ background: band.color, color: "#111114" }}
            >
              <span className="absolute left-4 top-3 font-mono text-[11px] uppercase tracking-[0.2em]">
                {band.label}
              </span>
              {/* With a stamp, the icon steps left so the stamp has the right side. */}
              <motion.span
                layout={!reduce}
                className="mt-3 flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#111114]"
              >
                <CategoryIcon category={event.category ?? "other"} />
              </motion.span>
            </div>
          )}
        </motion.div>

        <motion.div className="bg-surface px-6 pb-4 pt-4" {...line(1)}>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            {accepted ? "Going · FoxPassport" : "Admit one · FoxPassport"}
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold leading-tight">
            {event.name ?? "An event"}
          </h1>
        </motion.div>

        {/* The tear line. Its side notches are cut out, so the page's glow
            shows through them. */}
        <motion.div
          className="relative flex h-7 items-center"
          style={{ background: TEAR }}
          aria-hidden="true"
          {...line(2)}
        >
          <span className="mx-6 flex flex-1 items-center gap-2">
            <span className="h-0 flex-1 border-t-2 border-dashed border-[#34343a]" />
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface ring-1 ring-accent/60">
              {}
              <img src="/foxonlylogo.png" alt="" className="h-4 w-4" />
            </span>
            <span className="h-0 flex-1 border-t-2 border-dashed border-[#34343a]" />
          </span>
        </motion.div>

        <motion.dl
          className="grid bg-surface grid-cols-[76px_minmax(0,1fr)] gap-y-2.5 px-6 pb-5 pt-2 text-[15px]"
          {...line(3)}
        >
          <dt className="pt-0.5 font-mono text-[11px] uppercase tracking-wider text-white/55">
            Date
          </dt>
          <dd className="font-semibold">{formatDay(event.startAt)}</dd>
          <dt className="pt-0.5 font-mono text-[11px] uppercase tracking-wider text-white/55">
            Time
          </dt>
          <dd className="font-semibold">{formatTime(event.startAt)}</dd>
          {where && (
            <>
              <dt className="pt-0.5 font-mono text-[11px] uppercase tracking-wider text-white/55">
                Where
              </dt>
              <dd className="font-semibold">
                {accepted && invitation.address ? (
                  <>
                    {event.placeName && (
                      <span className="block">{event.placeName}</span>
                    )}
                    <span className="mt-0.5 block font-normal text-white/85">
                      {invitation.address}
                    </span>
                    <a
                      href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
                        [event.placeName, invitation.address]
                          .filter(Boolean)
                          .join(", "),
                      )}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-1.5 inline-block text-[13px] font-bold text-accent"
                    >
                      Open in Maps
                    </a>
                  </>
                ) : (
                  <>
                    {where}
                    <span className="mt-0.5 block text-xs font-normal text-white/55">
                      Exact address once you say yes
                    </span>
                  </>
                )}
              </dd>
            </>
          )}
        </motion.dl>

        {children && (
          <motion.div className="bg-surface px-6 pb-6" {...line(4)}>
            {children}
          </motion.div>
        )}

        {stamp && stampNow && (
          // The entry stamp (design A, picked 2026-12-07): the ink stamp a
          // border officer puts in a passport. A dark box with a double
          // border and ink-coloured text, so it reads on the lime band and on
          // an event photo; it sits on the band's right side, clear of the
          // event's name.
          <motion.div
            key={stamp}
            role="img"
            aria-label={stamp === "going" ? "Going" : "Not going"}
            initial={reduce ? false : { scale: 1.8, opacity: 0, rotate: -12 }}
            animate={{ scale: 1, opacity: 1, rotate: -6 }}
            transition={{ type: "spring", stiffness: 520, damping: 18 }}
            className="pointer-events-none absolute right-3 top-4 flex w-[118px] flex-col items-center gap-[3px] rounded-lg px-2 pb-1.5 pt-2 text-center"
            style={{
              background: "#111114",
              color: ink,
              boxShadow: `inset 0 0 0 2.5px ${ink}, inset 0 0 0 5px #111114, inset 0 0 0 6.5px ${ink}, 0 6px 14px rgba(0,0,0,0.35)`,
            }}
          >
            <span className="font-mono text-[8px] font-bold uppercase tracking-[0.2em]">
              FoxPassport
            </span>
            <span className="flex items-center gap-1.5 font-display font-black leading-none">
              <FoxMark />
              {stamp === "going" ? (
                <span className="text-[20px] tracking-wide">GOING</span>
              ) : (
                <span className="text-left text-[12px] leading-[1.05] tracking-wide">
                  NOT
                  <br />
                  GOING
                </span>
              )}
            </span>
            <span className="font-mono text-[7px] font-bold uppercase tracking-[0.12em] opacity-90">
              {stamp === "going" ? "Entry" : "Declined"} ·{" "}
              {formatStampDay(event.startAt)}
            </span>
          </motion.div>
        )}
      </div>
      {celebrate && stamp === "going" && stampNow && <Confetti />}
    </motion.div>
  );
}
