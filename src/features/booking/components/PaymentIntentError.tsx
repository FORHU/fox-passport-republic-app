import Link from "next/link";
import type { PaymentFailure } from "@/features/booking/lib/payment";

/**
 * Why a payment couldn't start, in the server's own words. "Try again" only
 * when a second try can change the answer; otherwise a way to the booking.
 */
export default function PaymentIntentError({
  failure,
  onRetry,
  bookingHref,
  waiting = false,
  retryLabel = "Try again",
}: {
  failure: PaymentFailure;
  onRetry: () => void;
  bookingHref?: string;
  /** Amber, for "not yet" rather than "no" (a venue still to approve). */
  waiting?: boolean;
  retryLabel?: string;
}) {
  return (
    <div
      role="alert"
      className={`flex items-start gap-3 rounded-xl p-4 mb-6 border ${
        waiting
          ? "bg-amber-500/10 border-amber-500/30"
          : "bg-red-500/10 border-red-500/30"
      }`}
    >
      <span
        aria-hidden="true"
        className={`material-symbols-outlined text-[18px] mt-0.5 shrink-0 ${
          waiting ? "text-amber-400" : "text-red-400"
        }`}
      >
        {waiting ? "hourglass_top" : "error"}
      </span>
      <div>
        <p
          className={`text-sm font-medium ${
            waiting ? "text-amber-300" : "text-red-400"
          }`}
        >
          {failure.message}
        </p>
        {failure.canRetry ? (
          <button
            type="button"
            onClick={onRetry}
            className="mt-2 text-xs text-white/60 hover:text-white underline"
          >
            {retryLabel}
          </button>
        ) : (
          bookingHref && (
            <Link
              href={bookingHref}
              className="mt-2 inline-block text-xs text-white/60 hover:text-white underline"
            >
              View booking
            </Link>
          )
        )}
      </div>
    </div>
  );
}
