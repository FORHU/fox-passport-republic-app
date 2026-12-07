"use client";

import React from "react";
import Link from "next/link";
import RequireAuth from "@/shared/auth/RequireAuth";
import LandingHeader from "@/shared/components/layout/LandingHeader";
import { formatDate } from "@/shared/components/ui/DateRangePicker";
import {
  useMatchRequestInbox,
  useMyMatchRequests,
} from "../hooks/useMatchRequests";
import {
  KIND_LABEL,
  STATE_LABEL,
  localDay,
  locationOf,
  stateTone,
} from "../lib/matchRequestView";
import type { MatchRequest } from "../types/matchRequest";

const TONE_CLASS = {
  waiting: "bg-white/5 text-white/60",
  action: "bg-accent/15 text-accent",
  done: "bg-emerald-500/15 text-emerald-400",
  ended: "bg-white/5 text-white/40",
} as const;

export function StateBadge({ state }: { state: MatchRequest["state"] }) {
  return (
    <span
      className={`inline-block shrink-0 rounded-full px-3 py-1 text-[10px] font-bold uppercase tracking-wider ${TONE_CLASS[stateTone(state)]}`}
    >
      {STATE_LABEL[state]}
    </span>
  );
}

function RequestRow({
  r,
  counterpart,
}: {
  r: MatchRequest;
  counterpart: string;
}) {
  return (
    <li>
      <Link
        href={`/match-requests/${r.id}`}
        className="flex items-center justify-between gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 transition-colors hover:border-white/20"
      >
        <div className="min-w-0">
          <p className="truncate font-bold text-white">
            {KIND_LABEL[r.kind]} · {counterpart}
          </p>
          <p className="truncate text-xs text-text-muted">
            {formatDate(localDay(r.startAt))} · {r.guestCount} guests ·{" "}
            {locationOf(r)}
          </p>
        </div>
        <StateBadge state={r.state} />
      </Link>
    </li>
  );
}

function Section({
  title,
  empty,
  query,
  counterpart,
}: {
  title: string;
  empty: string;
  query: ReturnType<typeof useMyMatchRequests>;
  counterpart: (r: MatchRequest) => string;
}) {
  return (
    <section className="space-y-3">
      <h2 className="text-sm font-bold uppercase tracking-widest text-text-muted">
        {title}
      </h2>
      {query.isLoading ? (
        <p className="text-sm text-text-muted" role="status">
          Loading…
        </p>
      ) : query.isError ? (
        <p className="text-sm text-red-400" role="alert">
          These requests couldn&apos;t be loaded.
        </p>
      ) : (query.data ?? []).length === 0 ? (
        <p className="text-sm text-text-muted">{empty}</p>
      ) : (
        <ul className="space-y-3">
          {query.data!.map((r) => (
            <RequestRow key={r.id} r={r} counterpart={counterpart(r)} />
          ))}
        </ul>
      )}
    </section>
  );
}

/**
 * The match request inbox (app#445): what the signed-in person sent, and what
 * waits on them as Event Foxer or as a venue's Mayor. One place for the new
 * workflow; the Passport keeps the older matches.
 */
export default function MatchRequestsInboxClient() {
  const mine = useMyMatchRequests();
  const inbox = useMatchRequestInbox();

  return (
    <RequireAuth>
      <LandingHeader />
      <main className="mx-auto max-w-3xl space-y-10 px-4 pb-20 pt-32">
        <header className="space-y-2">
          <h1 className="font-display text-2xl font-bold text-white">
            Match requests
          </h1>
          <p className="text-sm text-text-muted">
            Requests you sent to Event Foxers, and requests waiting for your
            answer.
          </p>
        </header>
        <Section
          title="Waiting for you"
          empty="Nothing is waiting for your answer."
          query={inbox}
          counterpart={(r) => r.client.name ?? "A Citizen"}
        />
        <Section
          title="Sent"
          empty="You haven't sent a match request yet."
          query={mine}
          counterpart={(r) => r.foxer.name ?? "An Event Foxer"}
        />
      </main>
    </RequireAuth>
  );
}
