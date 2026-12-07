import { motion, useReducedMotion } from "motion/react";
import { CategoryIcon } from "./CategoryIcon";
import { Confetti } from "./Confetti";
import {
  CATEGORY_BAND,
  formatDay,
  formatTime,
} from "@/features/invitation/lib/invitation";
import type { Invitation } from "@/features/invitation/types/invitation.types";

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
  children,
}: {
  invitation: Invitation;
  /** The answer stamped on the ticket, once given. */
  stamp: "going" | "notGoing" | null;
  /** The guest just said yes: shake as the stamp lands, and confetti. */
  celebrate?: boolean;
  /** The answer controls or the next step, under the facts. */
  children?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  const { event } = invitation;
  const accepted = invitation.status === "accepted";
  const band = CATEGORY_BAND[event.category ?? "other"];
  const where = [event.placeName, event.city].filter(Boolean).join(" · ");

  return (
    // The stamp lands with a small shake of the whole ticket (on a yes just
    // given); confetti flies outside the card, so it isn't clipped.
    <motion.div
      className="relative"
      initial={false}
      animate={
        celebrate && stamp && !reduce
          ? { x: [0, -7, 7, -4, 4, 0], rotate: [0, -0.6, 0.6, 0] }
          : { x: 0, rotate: 0 }
      }
      transition={{ duration: 0.45, delay: 0.12 }}
    >
      <div className="relative overflow-hidden rounded-2xl text-white shadow-[0_24px_60px_rgba(0,0,0,0.45)]">
        {event.photoUrl ? (
          // A remote, per-event picture; next/image would need every host listed.

          <img
            src={event.photoUrl}
            alt={event.name ?? "Event photo"}
            className="block h-36 w-full object-cover"
          />
        ) : (
          <div
            className="relative flex h-28 items-center justify-center"
            style={{ background: band.color, color: "#111114" }}
          >
            <span className="absolute left-4 top-3 font-mono text-[11px] uppercase tracking-[0.2em]">
              {band.label}
            </span>
            <span className="flex h-14 w-14 items-center justify-center rounded-full border-2 border-[#111114]">
              <CategoryIcon category={event.category ?? "other"} />
            </span>
          </div>
        )}

        <div className="bg-surface px-6 pb-4 pt-4">
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-accent">
            {accepted ? "Going · FoxPassport" : "Admit one · FoxPassport"}
          </p>
          <h1 className="mt-2 font-display text-2xl font-bold leading-tight">
            {event.name ?? "An event"}
          </h1>
        </div>

        {/* The tear line. Its side notches are cut out, so the page's glow
            shows through them. */}
        <div
          className="relative flex h-7 items-center"
          style={{ background: TEAR }}
          aria-hidden="true"
        >
          <span className="mx-6 flex flex-1 items-center gap-2">
            <span className="h-0 flex-1 border-t-2 border-dashed border-[#34343a]" />
            <span className="flex h-6 w-6 items-center justify-center rounded-full bg-surface ring-1 ring-accent/60">
              {}
              <img src="/foxonlylogo.png" alt="" className="h-4 w-4" />
            </span>
            <span className="h-0 flex-1 border-t-2 border-dashed border-[#34343a]" />
          </span>
        </div>

        <dl className="grid bg-surface grid-cols-[76px_minmax(0,1fr)] gap-y-2.5 px-6 pb-5 pt-2 text-[15px]">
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
        </dl>

        {children && <div className="bg-surface px-6 pb-6">{children}</div>}

        {stamp && (
          <motion.div
            key={stamp}
            role="img"
            aria-label={stamp === "going" ? "Going" : "Not going"}
            initial={reduce ? false : { scale: 1.8, opacity: 0, rotate: -14 }}
            animate={{ scale: 1, opacity: 1, rotate: -14 }}
            transition={{ type: "spring", stiffness: 520, damping: 18 }}
            className="pointer-events-none absolute right-4 top-4 flex h-24 w-24 items-center justify-center rounded-full border-4 text-center font-display text-base font-black leading-tight"
            style={{
              borderColor: stamp === "going" ? "#7DBE3C" : "#9a9aa2",
              color: stamp === "going" ? "#7DBE3C" : "#9a9aa2",
              background: "rgba(17,17,20,0.55)",
            }}
          >
            {stamp === "going" ? (
              "GOING"
            ) : (
              <span>
                NOT
                <br />
                GOING
              </span>
            )}
          </motion.div>
        )}
      </div>
      {celebrate && stamp === "going" && <Confetti />}
    </motion.div>
  );
}
