"use client";

import React from "react";
import Link from "next/link";
import { FocusOnMount } from "@/shared/components/ui/FocusOnMount";
import LandingHeader from "@/shared/components/layout/LandingHeader";

/** Stripe's `redirect_status`, when it says the payment isn't done. */
export function unfinishedPayment(
  redirectStatus: string | null,
): "processing" | "failed" | null {
  if (!redirectStatus || redirectStatus === "succeeded") return null;
  return redirectStatus === "processing" || redirectStatus === "pending"
    ? "processing"
    : "failed";
}

/** Shown while Stripe is still working on a payment: not paid, not failed. */
export function PaymentProcessingNotice() {
  return (
    <div
      role="status"
      className="rounded-xl border border-white/15 bg-white/5 p-4 text-sm text-white"
    >
      Your payment is still being processed, so your booking isn&apos;t
      confirmed yet. Please don&apos;t pay again. You can follow it in{" "}
      <Link href="/booking" className="underline underline-offset-2">
        My Bookings
      </Link>
      .
    </div>
  );
}

/**
 * What a success page shows when Stripe sent the customer back without a
 * finished payment (app#644). Those pages used to say "Confirmed" anyway.
 */
export default function PaymentNotComplete({
  status,
}: {
  status: "processing" | "failed";
}) {
  return (
    <div className="bg-background text-text-main min-h-screen font-body">
      <LandingHeader />
      <main className="mx-auto max-w-xl px-4 pt-32 pb-28 text-center">
        <h1 className="mb-4 font-display text-3xl font-bold text-white">
          <FocusOnMount>{status === "processing"
            ? "Payment is being processed"
            : "Payment not completed"}</FocusOnMount>
        </h1>
        {status === "processing" ? (
          <PaymentProcessingNotice />
        ) : (
          <>
            <p className="mb-6 text-text-muted">
              We couldn&apos;t confirm a payment, so this booking isn&apos;t
              confirmed. Open it in My Bookings to see its status and pay.
            </p>
            <Link
              href="/booking"
              className="inline-flex min-h-11 items-center rounded-xl bg-accent px-6 font-bold text-black"
            >
              My Bookings
            </Link>
          </>
        )}
      </main>
    </div>
  );
}
