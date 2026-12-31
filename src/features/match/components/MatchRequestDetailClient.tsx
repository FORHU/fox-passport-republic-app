"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import RequireAuth from "@/shared/auth/RequireAuth";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import LandingHeader from "@/shared/components/layout/LandingHeader";
import { formatDate } from "@/shared/components/ui/DateRangePicker";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { formatCurrency } from "@/shared/lib/currency";
import { useCheckoutStore } from "@/shared/store/useCheckoutStore";
import {
  useMatchRequest,
  useMatchRequestActions,
} from "../hooks/useMatchRequests";
import {
  KIND_LABEL,
  STATE_LABEL,
  actionsFor,
  localDay,
  locationOf,
  money,
  openQuote,
  viewerOf,
} from "../lib/matchRequestView";
import type { MatchQuote, MatchRequestDetail } from "../types/matchRequest";
import { StateBadge } from "./MatchRequestsInboxClient";
import { QuoteBuilder } from "./QuoteBuilder";

const lineName = (l: MatchQuote["lines"][number]) =>
  l.service?.name ?? l.asset?.name ?? l.venue?.name ?? "Item";

function QuoteCard({ quote }: { quote: MatchQuote }) {
  return (
    <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5">
      <div className="flex items-center justify-between gap-4">
        <p className="font-bold text-white">Quotation</p>
        <span className="text-xs text-text-muted">
          {quote.status === "sent"
            ? `Valid until ${new Date(quote.expiresAt).toLocaleString()}`
            : quote.status}
        </span>
      </div>
      <ul className="space-y-1 text-sm">
        {quote.lines.map((l) => (
          <li key={l.id} className="flex justify-between gap-4">
            <span className="text-white/80">
              {lineName(l)}
              {l.quantity > 1 ? ` × ${l.quantity}` : ""}
            </span>
            <span className="text-white">
              {/* The whole line, for every one of them. */}
              {formatCurrency(money(l.agreedPrice))}
            </span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-white/10 pt-3 text-sm">
        <div className="flex justify-between">
          <dt className="text-text-muted">Platform fee</dt>
          <dd className="text-white">
            {formatCurrency(money(quote.platformFeeAmount))}
          </dd>
        </div>
        {money(quote.processingFeeAmount) > 0 && (
          <div className="flex justify-between">
            <dt className="text-text-muted">Processing fee</dt>
            <dd className="text-white">
              {formatCurrency(money(quote.processingFeeAmount))}
            </dd>
          </div>
        )}
        <div className="flex justify-between font-bold">
          <dt className="text-white">Total</dt>
          <dd className="text-accent">
            {formatCurrency(money(quote.totalAmount))}
          </dd>
        </div>
      </dl>
      {quote.note && (
        <p className="text-sm italic text-white/60">&quot;{quote.note}&quot;</p>
      )}
      {quote.declineReason && (
        <p className="text-sm text-white/60">Declined: {quote.declineReason}</p>
      )}
    </div>
  );
}

/** Accept, or decline with an optional reason. */
function AnswerButtons({
  acceptLabel,
  declineLabel,
  busy,
  onAccept,
  onDecline,
}: {
  acceptLabel: string;
  declineLabel: string;
  busy: boolean;
  onAccept: () => void;
  onDecline: (reason?: string) => void;
}) {
  const [declining, setDeclining] = useState(false);
  const [reason, setReason] = useState("");
  if (declining) {
    return (
      <div className="space-y-3">
        <label className="block space-y-1">
          <span className="text-xs font-bold uppercase tracking-widest text-text-muted">
            Why? (optional)
          </span>
          <textarea
            value={reason}
            maxLength={500}
            onChange={(e) => setReason(e.target.value)}
            rows={2}
            className="w-full rounded-xl border border-white/10 bg-black/20 p-3 text-sm text-white"
          />
        </label>
        <div className="flex gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => onDecline(reason.trim() || undefined)}
            className="rounded-full border border-red-400/40 px-5 py-2 text-sm font-bold text-red-300 disabled:opacity-50"
          >
            {declineLabel}
          </button>
          <button
            type="button"
            onClick={() => setDeclining(false)}
            className="rounded-full px-5 py-2 text-sm text-white/60"
          >
            Back
          </button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex gap-3">
      <button
        type="button"
        disabled={busy}
        onClick={onAccept}
        className="rounded-full bg-accent px-6 py-3 font-bold text-black disabled:opacity-50"
      >
        {acceptLabel}
      </button>
      <button
        type="button"
        disabled={busy}
        onClick={() => setDeclining(true)}
        className="rounded-full border border-white/10 px-6 py-3 text-white disabled:opacity-50"
      >
        {declineLabel}
      </button>
    </div>
  );
}

function Detail({ r }: { r: MatchRequestDetail }) {
  const router = useRouter();
  const userId = useAuthStore((s) => s.user?.id ?? s.user?.userId ?? null);
  const viewer = viewerOf(r, userId);
  const quote = openQuote(r.quotes);
  const can = actionsFor(viewer, r, r.quotes);
  const act = useMatchRequestActions(r.id);
  const busy = Object.values(act).some((m) => m.isPending);

  const run = async (step: () => Promise<unknown>, done: string) => {
    try {
      await step();
      toast.success(done);
    } catch (e) {
      toast.error(getApiErrorMessage(e, "That didn't work. Please try again."));
    }
  };

  const pay = async () => {
    try {
      const res = await act.pay.mutateAsync();
      if (!res.clientSecret) {
        // Nothing to pay: the booking is confirmed already.
        toast.success("Booked");
        return;
      }
      const checkout = useCheckoutStore.getState();
      checkout.setConfig({
        venueId: r.venueId,
        templateId: r.templateId,
        venueName: `${r.foxer.name ?? "Event"} · ${KIND_LABEL[r.kind]}`,
        venueLocation: locationOf(r),
        checkInDate: localDay(r.startAt),
        checkInTime: new Date(r.startAt).toLocaleTimeString("en-US", {
          hour: "2-digit",
          minute: "2-digit",
        }),
        nights: 0,
        totalAmount: Number(res.total),
        guestCount: r.guestCount,
      });
      // Checkout asks the server what is due for this booking.
      checkout.setDraftIds(res.eventId, res.bookingId);
      router.push("/checkout");
    } catch (e) {
      toast.error(getApiErrorMessage(e, "Payment couldn't start."));
    }
  };

  const counterpart =
    viewer === "client"
      ? (r.foxer.name ?? "the Event Foxer")
      : (r.client.name ?? "the Citizen");

  return (
    <main className="mx-auto max-w-3xl space-y-8 px-4 pb-20 pt-32">
      <Link
        href="/match-requests"
        className="text-sm text-text-muted hover:text-white"
      >
        ← Match requests
      </Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-widest text-accent/70">
            {KIND_LABEL[r.kind]}
          </p>
          <h1 className="font-display text-2xl font-bold text-white">
            {viewer === "client"
              ? `With ${counterpart}`
              : `From ${counterpart}`}
          </h1>
        </div>
        <StateBadge state={r.state} />
      </header>

      <dl className="grid gap-4 rounded-2xl border border-white/10 bg-white/5 p-5 text-sm sm:grid-cols-2">
        <div>
          <dt className="text-text-muted">Where</dt>
          <dd className="font-bold text-white">{locationOf(r)}</dd>
        </div>
        <div>
          <dt className="text-text-muted">When</dt>
          <dd className="font-bold text-white">
            {formatDate(localDay(r.startAt))}
            {localDay(r.endAt) !== localDay(r.startAt)
              ? ` → ${formatDate(localDay(r.endAt))}`
              : ""}
          </dd>
        </div>
        <div>
          <dt className="text-text-muted">Guests</dt>
          <dd className="font-bold text-white">{r.guestCount}</dd>
        </div>
        {r.mayorDeadline && r.state === "awaiting_mayor" && (
          <div>
            <dt className="text-text-muted">Venue answers by</dt>
            <dd className="font-bold text-white">
              {new Date(r.mayorDeadline).toLocaleString()}
            </dd>
          </div>
        )}
        {r.note && (
          <div className="sm:col-span-2">
            <dt className="text-text-muted">Note</dt>
            <dd className="whitespace-pre-wrap text-white/80">{r.note}</dd>
          </div>
        )}
        {r.declineReason && (
          <div className="sm:col-span-2">
            <dt className="text-text-muted">Reason</dt>
            <dd className="text-white/80">{r.declineReason}</dd>
          </div>
        )}
      </dl>

      {can.mayorRespond && (
        <section className="space-y-3">
          <h2 className="font-bold text-white">
            Can this event happen at {r.venue?.name ?? "your venue"}?
          </h2>
          <AnswerButtons
            acceptLabel="Allow"
            declineLabel="Decline"
            busy={busy}
            onAccept={() =>
              run(
                () => act.mayorRespond.mutateAsync({ accept: true }),
                "Allowed",
              )
            }
            onDecline={(reason) =>
              run(
                () => act.mayorRespond.mutateAsync({ accept: false, reason }),
                "Declined",
              )
            }
          />
        </section>
      )}

      {can.foxerRespond && (
        <section className="space-y-3">
          <h2 className="font-bold text-white">Take this request?</h2>
          <AnswerButtons
            acceptLabel="Accept"
            declineLabel="Decline"
            busy={busy}
            onAccept={() =>
              run(
                () => act.foxerRespond.mutateAsync({ accept: true }),
                "Accepted",
              )
            }
            onDecline={(reason) =>
              run(
                () => act.foxerRespond.mutateAsync({ accept: false, reason }),
                "Declined",
              )
            }
          />
        </section>
      )}

      {can.sendQuote && (
        <section className="space-y-3">
          <h2 className="font-bold text-white">Send a quotation</h2>
          <QuoteBuilder
            foxerId={r.foxerId}
            venueName={r.venue?.name}
            sending={act.sendQuote.isPending}
            onSend={(lines, note) =>
              run(
                () => act.sendQuote.mutateAsync({ lines, note }),
                "Quotation sent",
              )
            }
          />
        </section>
      )}

      {r.quotes.length > 0 && (
        <section className="space-y-3">
          {quote && <QuoteCard quote={quote} />}
          {can.answerQuote && (
            <AnswerButtons
              acceptLabel="Accept quotation"
              declineLabel="Decline quotation"
              busy={busy}
              onAccept={() =>
                run(() => act.acceptQuote.mutateAsync(), "Quotation accepted")
              }
              onDecline={(reason) =>
                run(
                  () => act.declineQuote.mutateAsync(reason),
                  "Quotation declined",
                )
              }
            />
          )}
          {r.quotes
            .filter((q) => q.id !== quote?.id)
            .map((q) => (
              <QuoteCard key={q.id} quote={q} />
            ))}
        </section>
      )}

      {(can.pay || can.cancel) && (
        <section className="flex flex-wrap gap-3">
          {can.pay && (
            <button
              type="button"
              disabled={busy}
              onClick={pay}
              className="rounded-full bg-accent px-8 py-3 font-bold text-black disabled:opacity-50"
            >
              {act.pay.isPending ? "Starting payment…" : "Pay to book"}
            </button>
          )}
          {can.cancel && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                run(() => act.cancel.mutateAsync(), "Request cancelled")
              }
              className="rounded-full border border-white/10 px-6 py-3 text-white/70 disabled:opacity-50"
            >
              Cancel request
            </button>
          )}
        </section>
      )}

      {r.bookingId && (
        <p className="text-sm text-text-muted">
          <Link
            href={`/booking/${r.bookingId}`}
            className="text-accent underline"
          >
            View the booking
          </Link>
        </p>
      )}

      {r.history.length > 0 && (
        <section className="space-y-2">
          <h2 className="text-sm font-bold uppercase tracking-widest text-text-muted">
            History
          </h2>
          <ol className="space-y-1 text-sm text-white/70">
            {r.history.map((h, i) => (
              <li key={i}>
                {new Date(h.createdAt).toLocaleString()} ·{" "}
                {STATE_LABEL[h.toState]}
                {h.note ? ` — ${h.note}` : ""}
              </li>
            ))}
          </ol>
        </section>
      )}
    </main>
  );
}

/**
 * One match request (app#445): the same record for the Citizen, the Event
 * Foxer and the venue's Mayor, with the steps each may take. Anyone else gets
 * the API's 404, shown as "not found".
 */
export default function MatchRequestDetailClient({ id }: { id: string }) {
  const { data, isLoading, isError, error } = useMatchRequest(id);
  return (
    <RequireAuth>
      <LandingHeader />
      {isLoading ? (
        <p className="pt-40 text-center text-sm text-text-muted" role="status">
          Loading…
        </p>
      ) : isError || !data ? (
        <div className="mx-auto max-w-md space-y-3 px-4 pt-40 text-center">
          <p className="font-bold text-white" role="alert">
            {getApiErrorMessage(error, "This request wasn't found.")}
          </p>
          <Link href="/match-requests" className="text-accent underline">
            Back to match requests
          </Link>
        </div>
      ) : (
        <Detail r={data} />
      )}
    </RequireAuth>
  );
}
