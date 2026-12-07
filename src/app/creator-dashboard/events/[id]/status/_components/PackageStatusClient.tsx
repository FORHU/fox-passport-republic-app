"use client";

import React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import {
  usePackageStatus,
  useSendPackageForReview,
} from "@/features/dashboard/hooks/usePackageStatus";
import { matchDeclineReasonLabel } from "@/features/gamification/lib/matchDeclineReasons";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import {
  daysLeft,
  daysLeftText,
  linesToSwap,
  packageStage,
  waitingLines,
  type PackageLine,
  type PackageStage,
  type PackageStanding,
} from "@/shared/lib/packageStanding";

const STAGE_LABEL: Record<PackageStage, string> = {
  building: "Building the team",
  ready: "Ready",
  inReview: "In review",
  live: "Live",
  rejected: "Not approved",
  archived: "Archived",
};

const KIND_LABEL: Record<PackageLine["kind"], string> = {
  venue: "Venue",
  gear: "Gear",
  service: "Service",
};

/** The stage's headline and what to do next, as on mobile. */
function headline(p: PackageStanding): { head: string; body: string | null } {
  switch (packageStage(p)) {
    case "building": {
      if (p.lines.length === 0) {
        return {
          head: "Add your Suppliers",
          body: "No Suppliers yet. Add a venue, gear or a service in the builder.",
        };
      }
      const swap = linesToSwap(p).length;
      const waiting = waitingLines(p).length;
      const head =
        swap > 0
          ? swap === 1
            ? "1 Supplier to replace"
            : `${swap} Suppliers to replace`
          : waiting === 1
            ? "Waiting for 1 Supplier"
            : `Waiting for ${waiting} Suppliers`;
      return {
        head,
        body: "It can be sent for review once every required Supplier has accepted.",
      };
    }
    case "ready":
      return {
        head: "Every Supplier agreed",
        body: "Send it for review. The admin checks it, then it goes live for guests.",
      };
    case "inReview":
      return {
        head: "The admin is checking it",
        body: "It goes live for guests as soon as it is approved.",
      };
    case "live":
      return {
        head: "Guests can book it",
        body: "If a required Supplier leaves, it goes back to building so you can find someone else.",
      };
    case "rejected":
      return {
        head: "Edit it and send it again",
        body: "Open it in the builder to fix it, then send it for review again.",
      };
    case "archived":
      return { head: "Not shown to guests", body: null };
  }
}

/** One line's answer, in words and colour. */
function answerOf(line: PackageLine, now: Date) {
  switch (line.answer) {
    case "accepted":
      return {
        label: "Accepted",
        className: "text-green-400",
        icon: "check_circle",
      };
    case "waiting":
      return {
        label: ["Waiting", daysLeftText(daysLeft(line, now))]
          .filter(Boolean)
          .join(" · "),
        className: "text-amber-400",
        icon: "schedule",
      };
    case "declined":
      return { label: "Declined", className: "text-red-400", icon: "cancel" };
    case "expired":
      return {
        label: "Didn't answer in 3 days",
        className: "text-amber-400",
        icon: "timer_off",
      };
    default:
      return {
        label: "Waiting for an answer",
        className: "text-white/50",
        icon: "help",
      };
  }
}

function LineRow({ line, now }: { line: PackageLine; now: Date }) {
  const answer = answerOf(line, now);
  const reason = matchDeclineReasonLabel(line.declineReason);
  const canMessage =
    !!line.supplierId && line.answer !== "accepted" && line.answer !== "other";
  return (
    <li className="flex flex-col gap-2 rounded-2xl border border-white/10 p-4 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <div className="text-[10px] font-bold uppercase tracking-widest text-white/40">
          {KIND_LABEL[line.kind]}
          {!line.required && " · Optional, not needed to publish"}
        </div>
        <div className="truncate font-bold">{line.name || "Unnamed"}</div>
        <div
          className={`mt-1 flex items-center gap-1 text-xs ${answer.className}`}
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden>
            {answer.icon}
          </span>
          {answer.label}
        </div>
        {line.answer === "declined" && (reason || line.declineNote) && (
          <p className="mt-1 text-xs text-white/60">
            {reason}
            {reason && line.declineNote ? ": " : ""}
            {line.declineNote && <q>{line.declineNote}</q>}
          </p>
        )}
      </div>
      {canMessage && (
        <Link
          href={`/messages?userId=${line.supplierId}&contextType=match_request${line.id ? `&contextId=${line.id}` : ""}`}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 self-start rounded-full border border-white/15 px-4 text-xs font-bold text-white/80 hover:bg-white/10 sm:self-auto"
        >
          <span className="material-symbols-outlined text-[16px]" aria-hidden>
            chat
          </span>
          Message
        </Link>
      )}
    </li>
  );
}

const STEPS: { label: string; done: (s: PackageStage) => boolean }[] = [
  {
    label: "Every required Supplier accepts",
    done: (s) => s !== "building",
  },
  {
    label: "You send it for review",
    done: (s) => s === "inReview" || s === "live" || s === "rejected",
  },
  { label: "The admin approves it", done: (s) => s === "live" },
  { label: "Live for guests", done: (s) => s === "live" },
];

/**
 * Where one of the Event Foxer's packages stands (web parity with
 * mobile#509): each required Supplier's answer, the optional ones, then
 * Send for review → Admin review → Live. Composes `dashboard` (the package
 * and sending it) and `gamification` (decline reason labels) at the app
 * layer.
 */
export default function PackageStatusClient({ id }: { id: string }) {
  const { data, isLoading, isError } = usePackageStatus(id);
  const send = useSendPackageForReview(id);
  const now = new Date();

  const onSend = () =>
    send.mutate(undefined, {
      onSuccess: () => toast.success("Sent for review"),
      // The API names who is still missing (SUPPLIERS_NOT_READY).
      onError: (err) =>
        toast.error(
          getApiErrorMessage(err, "Couldn't send it for review. Try again."),
        ),
    });

  return (
    <div className="bg-canvas text-white min-h-screen font-body antialiased">
      <DashboardHeader />
      <main className="pt-28 pb-28 sm:pb-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div>
            <Link
              href="/creator-dashboard/events"
              className="text-xs text-white/40 hover:text-white/70 transition-colors"
            >
              ← My events
            </Link>
            <h1 className="mt-2 text-2xl font-display font-bold">
              Package status{data ? ` · ${data.name}` : ""}
            </h1>
          </div>

          {isLoading && <p className="text-sm text-white/50">Loading…</p>}
          {isError && (
            <p className="text-sm text-red-400">
              We could not load this package.
            </p>
          )}

          {data && (
            <PackageStatusBody
              id={id}
              standing={data.standing}
              now={now}
              sending={send.isPending}
              onSend={onSend}
            />
          )}
        </div>
      </main>
    </div>
  );
}

function PackageStatusBody({
  id,
  standing,
  now,
  sending,
  onSend,
}: {
  id: string;
  standing: PackageStanding;
  now: Date;
  sending: boolean;
  onSend: () => void;
}) {
  const stage = packageStage(standing);
  const { head, body } = headline(standing);
  const required = standing.lines.filter((l) => l.required);
  const optional = standing.lines.filter((l) => !l.required);

  return (
    <>
      <section className="rounded-3xl border border-white/10 bg-surface p-5">
        <div className="text-[10px] font-bold uppercase tracking-widest text-accent">
          {STAGE_LABEL[stage]}
        </div>
        <h2 className="mt-1 text-xl font-bold">{head}</h2>
        {body && <p className="mt-1 text-sm text-white/60">{body}</p>}
        {stage === "rejected" && standing.rejectionReason && (
          <p className="mt-3 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">
            {standing.rejectionReason}
          </p>
        )}
        <div className="mt-4 flex flex-wrap gap-2">
          {stage === "ready" && (
            <button
              type="button"
              onClick={onSend}
              disabled={sending}
              className="h-10 rounded-full bg-accent px-5 text-sm font-bold text-black hover:opacity-90 disabled:opacity-50"
            >
              {sending ? "Sending…" : "Send for review"}
            </button>
          )}
          <Link
            href={`/creator-dashboard/events/${id}/edit`}
            className="inline-flex h-10 items-center rounded-full border border-white/15 px-5 text-sm font-bold text-white/80 hover:bg-white/10"
          >
            Open in builder
          </Link>
        </div>
      </section>

      <section className="space-y-3" aria-labelledby="pkg-suppliers">
        <h2
          id="pkg-suppliers"
          className="text-xs font-bold uppercase tracking-widest text-white/40"
        >
          Suppliers
        </h2>
        {standing.lines.length === 0 ? (
          <p className="text-sm text-white/50">
            No Suppliers yet. Add a venue, gear or a service in the builder.
          </p>
        ) : (
          <ul className="space-y-2">
            {[...required, ...optional].map((line, i) => (
              <LineRow
                key={line.id ?? `${line.kind}-${i}`}
                line={line}
                now={now}
              />
            ))}
          </ul>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="pkg-next">
        <h2
          id="pkg-next"
          className="text-xs font-bold uppercase tracking-widest text-white/40"
        >
          What happens next
        </h2>
        <ol className="space-y-2">
          {STEPS.map((step) => {
            const done = step.done(stage);
            return (
              <li
                key={step.label}
                className={`flex items-center gap-2 text-sm ${done ? "text-white" : "text-white/40"}`}
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${done ? "text-green-400" : ""}`}
                  aria-hidden
                >
                  {done ? "check_circle" : "radio_button_unchecked"}
                </span>
                {step.label}
                {done && <span className="sr-only"> (done)</span>}
              </li>
            );
          })}
        </ol>
      </section>
    </>
  );
}
