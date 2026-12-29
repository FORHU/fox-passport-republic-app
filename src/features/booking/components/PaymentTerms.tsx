"use client";

import { useCallback, useEffect, useId, useState } from "react";
import {
  fetchAssetBooking,
  fetchBookingById,
  fetchServiceBooking,
} from "@/features/booking/api/bookings";
import {
  agreedPolicyOf,
  cancellationLines,
  type AgreedPolicy,
} from "@/features/booking/lib/cancellationTerms";

const FETCH = {
  event: fetchBookingById,
  service: fetchServiceBooking,
  asset: fetchAssetBooking,
} as const;

// The API may answer a booking from its 30-second cache.
const POLICY_WAIT_MS = 5_000;
const POLICY_TRIES = 8;

type State =
  | { phase: "loading" }
  | { phase: "error" }
  | { phase: "ready"; policy: AgreedPolicy | null };

interface PaymentTermsProps {
  bookingId: string;
  kind: keyof typeof FETCH;
  agreed: boolean;
  /** Keep it stable (a state setter): a new one reloads the policy. */
  onAgreedChange: (agreed: boolean) => void;
}

/**
 * The booking's cancellation policy, and the box that has to be ticked before
 * paying (app#642), as in the mobile app. Show it once the payment has
 * started: that is when the API keeps the policy with the booking.
 */
export default function PaymentTerms({
  bookingId,
  kind,
  agreed,
  onAgreedChange,
}: PaymentTermsProps) {
  const id = useId();
  const [state, setState] = useState<State>({ phase: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let left = POLICY_TRIES;
    // What was ticked before belongs to a policy no longer on the screen.
    onAgreedChange(false);
    const load = () =>
      FETCH[kind](bookingId)
        .then((booking: unknown) => {
          if (!alive) return;
          const policy = agreedPolicyOf(booking);
          // Starting the payment always saves an event's or venue's policy, so
          // none means the API answered from before that: ask again, never
          // let someone agree to a policy we can't show.
          if (policy || kind !== "event") setState({ phase: "ready", policy });
          else if (--left > 0) timer = setTimeout(load, POLICY_WAIT_MS);
          else setState({ phase: "error" });
        })
        .catch(() => {
          if (alive) setState({ phase: "error" });
        });
    void load();
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [bookingId, kind, attempt, onAgreedChange]);

  const retry = useCallback(() => {
    setState({ phase: "loading" });
    setAttempt((n) => n + 1);
  }, []);

  return (
    <div className="space-y-4">
      <div
        id={`${id}-policy`}
        className="rounded-2xl border border-white/10 bg-white/5 p-4 text-sm text-text-muted"
      >
        <h3 className="mb-1 font-bold text-white">
          Cancellation policy
          {state.phase === "ready" && state.policy?.name
            ? `: ${state.policy.name}`
            : ""}
        </h3>
        {state.phase === "loading" && <p role="status">Loading the policy…</p>}
        {state.phase === "error" && (
          <p role="alert">
            We couldn&apos;t load the cancellation policy.{" "}
            <button
              type="button"
              onClick={retry}
              className="font-bold text-white underline underline-offset-2"
            >
              Try again
            </button>
          </p>
        )}
        {state.phase === "ready" &&
          (state.policy ? (
            <ul className="space-y-1">
              {cancellationLines(state.policy).map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
          ) : (
            <p>The cancellation policy shown on the listing applies.</p>
          ))}
      </div>

      <div className="flex items-start gap-3">
        <input
          id={`${id}-agree`}
          type="checkbox"
          checked={agreed}
          disabled={state.phase !== "ready"}
          aria-required="true"
          aria-describedby={`${id}-policy`}
          onChange={(e) => onAgreedChange(e.target.checked)}
          className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-accent disabled:cursor-not-allowed disabled:opacity-50"
        />
        <label
          htmlFor={`${id}-agree`}
          className="cursor-pointer text-sm text-text-muted"
        >
          I agree to the{" "}
          <a
            href="/terms"
            target="_blank"
            rel="noopener noreferrer"
            className="text-white underline underline-offset-2"
          >
            Terms of Service
            <span className="sr-only"> (opens in a new tab)</span>
          </a>{" "}
          and the cancellation policy above.
        </label>
      </div>
    </div>
  );
}
