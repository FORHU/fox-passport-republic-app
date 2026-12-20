import React from "react";
import Link from "next/link";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import {
  useAnswerInvitation,
  useInvitedEvents,
} from "@/features/booking/hooks/useInvitedEvents";
import type {
  InvitedEvent,
  InvitedWhen,
} from "@/features/booking/types/invitedEvent";
import { dateParts } from "./statusInk";
import { Arrow, SectionHead } from "./sheet";

/** What a state is called, its ink, and what it means for the guest. */
const STATE: Record<string, { label: string; ink: string; note?: string }> = {
  invited: { label: "Waiting for your answer", ink: "text-white/75" },
  going: { label: "You're going", ink: "text-(--accent-text)" },
  declined: { label: "You can't make it", ink: "text-white/60" },
  checked_in: { label: "Checked in", ink: "text-(--stamp-blue)" },
  awaiting_host: {
    label: "Waiting for the host",
    ink: "text-amber-700 dark:text-amber-400",
    note: "The invitation was sent to a different email, so the host has to approve your account.",
  },
  host_declined: {
    label: "The host didn't approve your account",
    ink: "text-(--stamp-red)",
    note: "Sign in with the email that was invited, or ask the host for a new invitation.",
  },
  cancelled: { label: "Cancelled", ink: "text-(--stamp-red)" },
};

/** After the event, an answer is history. */
const PAST: typeof STATE = {
  ...STATE,
  invited: { label: "You didn't answer", ink: "text-white/60" },
  going: { label: "You said yes", ink: "text-white/75" },
  declined: { label: "You said no", ink: "text-white/60" },
};

const HEAD: Record<InvitedWhen, { title: string; note: string }> = {
  upcoming: {
    title: "Invited",
    note: "Events other citizens asked you to. Soonest first.",
  },
  past: {
    title: "Past invitations",
    note: "Most recent first.",
  },
};

const BUTTON =
  "inline-flex min-h-11 items-center justify-center rounded-full px-5 text-sm transition-colors disabled:opacity-60";

/**
 * The events this person is a guest at, apart from the ones they booked
 * (app#607). Nothing while there are none, so a page without invitations
 * looks as it always did.
 */
export function InvitedSection({
  userId,
  when,
}: {
  userId: string | undefined;
  when: InvitedWhen;
}) {
  const query = useInvitedEvents(userId, when);
  const answer = useAnswerInvitation();
  const events = query.data?.pages.flatMap((p) => p.events) ?? [];
  const headId = `invited-${when}-title`;

  // The past is extra: only what they can still act on says it failed.
  if (query.isError && events.length === 0) {
    if (when === "past") return null;
    return (
      <section aria-labelledby={headId}>
        <SectionHead id={headId} title={HEAD[when].title} />
        <p role="alert" className="text-sm text-white/70">
          Couldn&apos;t load your invitations.{" "}
          <button
            type="button"
            onClick={() => query.refetch()}
            className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
          >
            Try again
          </button>
        </p>
      </section>
    );
  }
  if (events.length === 0) return null;

  const give = async (e: InvitedEvent, status: "accepted" | "declined") => {
    if (!e.attendeeId || answer.isPending) return;
    try {
      await answer.mutateAsync({ attendeeId: e.attendeeId, status });
      toast.success(
        status === "accepted"
          ? "You're going. Your QR is on the event's page."
          : "We told the host you can't make it.",
      );
    } catch (err) {
      toast.error(
        getApiErrorMessage(err, "Couldn't send your answer. Try again."),
      );
    }
  };

  return (
    <section aria-labelledby={headId}>
      <SectionHead
        id={headId}
        title={HEAD[when].title}
        count={query.data?.pages[0]?.total}
        note={HEAD[when].note}
      />
      <ul>
        {events.map((e, i) => (
          <InvitedRow
            key={e.attendeeId ?? `asked-${i}`}
            invited={e}
            past={when === "past"}
            busy={
              answer.isPending && answer.variables?.attendeeId === e.attendeeId
            }
            onAnswer={(status) => give(e, status)}
          />
        ))}
      </ul>
      {query.hasNextPage && (
        <button
          type="button"
          onClick={() => query.fetchNextPage()}
          disabled={query.isFetchingNextPage}
          className={`${BUTTON} mt-5 border border-white/30 font-bold text-white hover:bg-white/6`}
        >
          {query.isFetchingNextPage ? "Loading…" : "Show more"}
        </button>
      )}
    </section>
  );
}

function InvitedRow({
  invited: e,
  past,
  busy,
  onAnswer,
}: {
  invited: InvitedEvent;
  past: boolean;
  busy: boolean;
  onAnswer: (status: "accepted" | "declined") => void;
}) {
  const { day, month, weekday } = dateParts(e);
  const name = e.event.name ?? "An event";
  const state = (past ? PAST : STATE)[e.state];
  const asks = e.canAnswer && e.state === "invited";
  const href = e.bookingId ? `/booking/${e.bookingId}` : null;
  const facts = [
    e.hostFirstName && `From ${e.hostFirstName}`,
    new Date(e.startAt).toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    }),
    [e.place?.name, e.place?.city].filter(Boolean).join(", "),
  ].filter(Boolean);

  return (
    <li className="grid grid-cols-[3.5rem_1fr] gap-x-4 gap-y-4 border-b border-white/15 py-5 sm:grid-cols-[4.5rem_1fr_auto] sm:items-center sm:gap-x-6">
      <p className="sm:self-start">
        <span className="block text-xs font-semibold text-white/55">
          {weekday}
        </span>
        <span className="font-landing-mono block text-3xl leading-tight font-bold text-white tabular-nums">
          {day}
        </span>
        <span className="block text-xs font-semibold text-white/55">
          {month}
        </span>
      </p>

      <div className="min-w-0">
        <h3 className="text-lg leading-snug font-bold break-words text-white">
          {href ? (
            <Link
              href={href}
              className="transition-colors hover:text-(--accent-text)"
            >
              {name}
            </Link>
          ) : (
            name
          )}
        </h3>
        <p className="mt-1 text-sm text-white/70">{facts.join(" · ")}</p>
        {state && (
          <p
            className={`mt-3 inline-flex items-center gap-2 text-sm font-semibold ${state.ink}`}
          >
            <span
              className="h-2 w-2 shrink-0 rounded-full bg-current"
              aria-hidden
            />
            {state.label}
          </p>
        )}
        {state?.note && (
          <p className="mt-1 max-w-md text-sm text-white/60">{state.note}</p>
        )}
      </div>

      {(asks || href) && (
        <div className="col-span-2 flex flex-wrap items-center gap-3 sm:col-span-1 sm:justify-end">
          {asks ? (
            <>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAnswer("accepted")}
                aria-label={`Accept the invitation to ${name}`}
                className={`${BUTTON} bg-accent font-extrabold text-black hover:bg-accent-hover`}
              >
                I&apos;m going
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => onAnswer("declined")}
                aria-label={`Decline the invitation to ${name}`}
                className={`${BUTTON} border border-white/30 font-bold text-white hover:bg-white/6`}
              >
                Can&apos;t make it
              </button>
            </>
          ) : (
            <Link
              href={href!}
              className={`${BUTTON} group gap-2 border border-white/30 font-bold text-white hover:bg-white/6`}
            >
              View event
              <Arrow className="group-hover:translate-x-0.5" />
            </Link>
          )}
        </div>
      )}
    </li>
  );
}
