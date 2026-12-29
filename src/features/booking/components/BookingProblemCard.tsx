"use client";

import { useId, useRef, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchBookingProblems,
  reportBookingProblem,
  type BookingProblemStatus,
} from "@/features/booking/api/problems";
import { pollWhileVisible } from "@/shared/lib/realtime";

/** Bookings that were paid for and not cancelled. The API has the final say. */
const REPORTABLE = ["confirmed", "active", "completed"];
const MAX = 2000;

const STATUS: Record<BookingProblemStatus, string> = {
  open: "Being reviewed",
  upheld: "Decided in your favor",
  dismissed: "Closed",
};

/**
 * Where the booker reports a problem with an event, venue or package booking,
 * and follows what was decided (api#1000). Gear and services booked on their
 * own have this on their pass.
 */
export default function BookingProblemCard({
  bookingId,
  status,
}: {
  bookingId: string;
  status: string;
}) {
  const id = useId();
  const queryClient = useQueryClient();
  const [writing, setWriting] = useState(false);
  const [details, setDetails] = useState("");
  const title = useRef<HTMLHeadingElement>(null);
  // The focused button goes away with the form, so focus moves to the heading.
  const closeForm = () => {
    setWriting(false);
    title.current?.focus();
  };
  // Under `user-bookings`, which the `bookings` topic refreshes.
  const queryKey = ["user-bookings", "problems", bookingId];
  const {
    data: problems,
    isPending,
    isError,
    refetch,
  } = useQuery({
    queryKey,
    queryFn: () => fetchBookingProblems(bookingId),
    refetchInterval: pollWhileVisible,
  });
  const report = useMutation({
    mutationFn: () => reportBookingProblem(bookingId, details.trim()),
    onSuccess: () => {
      closeForm();
      setDetails("");
      return queryClient.invalidateQueries({ queryKey: ["user-bookings"] });
    },
  });

  if (isPending || problems === null) return null;
  const reported = problems ?? [];
  const canReport =
    !isError &&
    REPORTABLE.includes(status) &&
    !reported.some((p) => p.status === "open");
  if (!isError && !canReport && reported.length === 0) return null;

  const error = report.error as {
    response?: { data?: { message?: string } };
  } | null;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (details.trim() && !report.isPending) report.mutate();
  };

  return (
    <section
      aria-labelledby={`${id}-title`}
      className="glass-panel rounded-3xl p-4 sm:p-8 mt-6 space-y-4 print:hidden"
    >
      <h2
        id={`${id}-title`}
        ref={title}
        tabIndex={-1}
        className="text-xl font-display font-bold text-white outline-none"
      >
        Problem with this booking?
      </h2>

      {isError && (
        <div className="space-y-3">
          <p role="alert" className="text-sm text-text-muted">
            We couldn&apos;t check your reports.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-5 py-2.5 rounded-xl border border-white/10 text-white text-sm font-semibold hover:bg-white/5 transition-all"
          >
            Try again
          </button>
        </div>
      )}

      {reported.length > 0 && (
        <ul className="space-y-3">
          {reported.map((p) => (
            <li key={p.id} className="rounded-xl bg-white/5 p-4 space-y-2">
              <p className="flex flex-wrap justify-between gap-2 text-sm">
                <span className="font-semibold text-white">
                  {STATUS[p.status] ?? p.status}
                </span>
                <span className="text-text-muted">
                  Reported {new Date(p.createdAt).toLocaleDateString()}
                </span>
              </p>
              <p className="whitespace-pre-wrap wrap-break-word text-sm text-text-muted">
                {p.details}
              </p>
              {p.status === "open" ? (
                <p className="text-sm text-text-muted">
                  Our team is reviewing it. The Foxers aren&apos;t paid for this
                  booking until it&apos;s decided.
                </p>
              ) : (
                p.decision && (
                  <p className="whitespace-pre-wrap wrap-break-word text-sm text-white">
                    Our team&apos;s answer: {p.decision}
                  </p>
                )
              )}
            </li>
          ))}
        </ul>
      )}

      {canReport && !writing && (
        <>
          <p className="text-sm text-text-muted">
            Tell us as soon as you can. Our team reviews it before the Foxers
            are paid.
          </p>
          <button
            type="button"
            onClick={() => setWriting(true)}
            className="px-5 py-2.5 rounded-xl border border-red-500/30 text-red-400 text-sm font-semibold hover:bg-red-500/10 transition-all"
          >
            Report a problem
          </button>
        </>
      )}

      {canReport && writing && (
        <form onSubmit={submit} className="space-y-3">
          <label
            htmlFor={`${id}-details`}
            className="block text-sm font-semibold text-white"
          >
            What went wrong?
          </label>
          <textarea
            id={`${id}-details`}
            autoFocus
            required
            rows={4}
            maxLength={MAX}
            value={details}
            onChange={(e) => setDetails(e.target.value)}
            aria-describedby={`${id}-hint`}
            className="w-full resize-y rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white focus:border-accent focus:outline-none"
          />
          <p id={`${id}-hint`} className="text-xs text-text-muted">
            The Foxers on this booking will see what you write. Don&apos;t
            include card or ID numbers.
          </p>
          {report.isError && (
            <p role="alert" className="text-sm text-red-400">
              {error?.response?.data?.message ??
                "We couldn't send your report. Please try again."}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="submit"
              disabled={report.isPending || !details.trim()}
              className="px-5 py-2.5 rounded-xl bg-accent text-black text-sm font-bold hover:opacity-90 transition-all disabled:opacity-50"
            >
              {report.isPending ? "Sending…" : "Send report"}
            </button>
            <button
              type="button"
              onClick={() => {
                closeForm();
                report.reset();
              }}
              disabled={report.isPending}
              className="px-5 py-2.5 rounded-xl bg-white/5 text-white/70 text-sm font-semibold hover:bg-white/10 transition-all disabled:opacity-50"
            >
              Not now
            </button>
          </div>
        </form>
      )}
    </section>
  );
}
