"use client";

import React, { useEffect, useMemo, useId, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { loadStripe } from "@stripe/stripe-js";
import { Elements } from "@stripe/react-stripe-js";
import { useItemBookingStore } from "@/features/booking/store/useItemBookingStore";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { useThemeStore } from "@/shared/store/useThemeStore";
import { stripeElementsAppearance } from "@/shared/lib/theme";
import { usePaymentIntent } from "@/features/booking/hooks/usePaymentIntent";
import StripePaymentForm from "./StripePaymentForm";
import PaymentTerms from "./PaymentTerms";
import PaymentIntentError from "./PaymentIntentError";
import { useCurrency } from "@/shared/providers/CurrencyProvider";
import { DEFAULT_CURRENCY } from "@/shared/lib/currency";
import { formatCurrency } from "@/shared/lib/currency";
import { BackButton } from "@/shared/components/ui/BackButton";
import LandingHeader from "@/shared/components/layout/LandingHeader";
import { ServiceSessionsList } from "@/features/booking/components/ServiceSessionsList";

const stripePromise = loadStripe(
  process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "",
);

const TYPE_CONFIG = {
  service: {
    label: "Service Hire",
    icon: "build",
    color: "text-orange-400",
    badge: "bg-orange-400 text-black",
  },
  asset: {
    label: "Equipment Rental",
    icon: "inventory_2",
    color: "text-purple-400",
    badge: "bg-purple-400 text-black",
  },
} as const;

export default function ItemCheckoutClient() {
  const router = useRouter();
  const { user } = useAuthStore();
  const { currency, format } = useCurrency();
  const {
    itemType,
    itemName,
    itemImage,
    providerName,
    totalAmount,
    scheduledDate,
    sessions,
    location,
    bookingId,
    clientSecret,
    setClientSecret,
  } = useItemBookingStore();

  const theme = useThemeStore((s) => s.theme);

  const fieldId = useId();
  const [agreed, setAgreed] = useState(false);
  const typeConfig = itemType ? TYPE_CONFIG[itemType] : TYPE_CONFIG.service;
  const {
    start: fetchPaymentIntent,
    loading: loadingIntent,
    error: intentError,
    due,
  } = usePaymentIntent({
    bookingId,
    description: `${typeConfig.label}: ${itemName}`,
    onClientSecret: setClientSecret,
  });
  // What the card is charged comes from the server (api#559): the booking's
  // total less what is paid, in its country's currency. Checkout's own sum is
  // only shown until it answers.
  const amountToPay = due?.amount ?? totalAmount;
  const payCurrency = due?.currency ?? DEFAULT_CURRENCY;

  // The success page shows what was charged, in the charge's own currency.
  useEffect(() => {
    if (due) useItemBookingStore.setState({ charged: due });
  }, [due]);

  const formattedDate = scheduledDate
    ? new Date(scheduledDate).toLocaleDateString(undefined, {
        year: "numeric",
        month: "long",
        day: "numeric",
      })
    : null;

  const successUrl =
    typeof window !== "undefined"
      ? `${window.location.origin}/booking/item-success`
      : "/booking/item-success";

  // An ordinary card is charged without leaving the page, so open the success
  // page as Stripe's own redirect would (app#644).
  const onPaymentSuccess = (paymentIntentId: string) =>
    router.push(
      `/booking/item-success?payment_intent=${paymentIntentId}&redirect_status=succeeded`,
    );

  // Ask the server for the payment on arrival, a cached clientSecret too:
  // it hands back the same intent while the amount is unchanged, and this is
  // how checkout learns what it charges. The saved booking can load after the
  // first render, so it asks again once the booking is known (app#644).
  useEffect(() => {
    fetchPaymentIntent();
  }, [bookingId]);

  const elementsOptions = useMemo(
    () =>
      clientSecret
        ? { clientSecret, appearance: stripeElementsAppearance(theme) }
        : null,
    [clientSecret, theme],
  );

  return (
    <div className="bg-background bg-gradient-dark text-text-main antialiased min-h-screen flex flex-col selection:bg-accent selection:text-black font-body relative overflow-x-hidden grow">
      <LandingHeader />

      <main className="grow pt-20 sm:pt-32 pb-28 sm:pb-20 relative">
        <div className="absolute top-20 right-0 w-[500px] h-[500px] bg-primary/20 rounded-full blur-[120px] pointer-events-none animate-pulse-slow mix-blend-screen" />
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 relative z-10">
          <div className="mb-10">
            <div className="flex items-center justify-between mb-4 gap-4">
              <BackButton variant="label" fallback="/categories" />
              <div className="flex items-center gap-2 text-sm text-text-muted min-w-0">
                <Link
                  href="/categories"
                  className="hover:text-white transition-colors"
                >
                  Browse
                </Link>
                <span className="material-symbols-outlined text-[14px]">
                  chevron_right
                </span>
                <span className="text-white/60">{typeConfig.label}</span>
                <span className="material-symbols-outlined text-[14px]">
                  chevron_right
                </span>
                <span className="text-accent font-bold">Checkout</span>
              </div>
            </div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <h1 className="text-4xl md:text-5xl font-display font-bold text-white tracking-tight">
                  Confirm & Pay
                </h1>
              </div>
              <div className="flex items-center gap-4 bg-surface-highlight/30 px-6 py-3 rounded-full border border-white/5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white text-xs font-bold">
                    <span className="material-symbols-outlined text-[14px]">
                      check
                    </span>
                  </span>
                  <span className="text-sm font-medium text-text-muted">
                    Configure
                  </span>
                </div>
                <div className="w-8 h-px bg-white/10" />
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-black text-xs font-bold">
                    2
                  </span>
                  <span className="text-sm font-bold text-white">Pay</span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid lg:grid-cols-12 gap-8 lg:gap-12">
            {/* Payment Panel */}
            <div className="lg:col-span-8 space-y-8">
              <div className="glass-panel rounded-[2rem] p-8">
                <h2 className="text-2xl font-display font-bold text-white mb-6 flex items-center gap-3">
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-primary text-white text-sm">
                    1
                  </span>
                  Payment
                </h2>

                {loadingIntent && (
                  <div className="flex items-center gap-3 py-8 justify-center text-white/50">
                    <span className="h-5 w-5 rounded-full border-2 border-white/20 border-t-white/60 animate-spin" />
                    Initializing secure payment…
                  </div>
                )}

                {intentError && (
                  <PaymentIntentError
                    failure={intentError}
                    onRetry={fetchPaymentIntent}
                    bookingHref="/booking"
                  />
                )}

                {!loadingIntent &&
                  !intentError &&
                  clientSecret &&
                  elementsOptions && (
                    <Elements stripe={stripePromise} options={elementsOptions}>
                      <StripePaymentForm
                        onSuccess={onPaymentSuccess}
                        totalAmount={amountToPay}
                        currency={due?.currency}
                        returnUrl={successUrl}
                        payDisabled={!agreed}
                        beforePay={
                          bookingId && (
                            <PaymentTerms
                              bookingId={bookingId}
                              kind={itemType ?? "service"}
                              agreed={agreed}
                              onAgreedChange={setAgreed}
                            />
                          )
                        }
                      />
                    </Elements>
                  )}

                {!loadingIntent &&
                  !intentError &&
                  !bookingId && (
                    <div className="py-8 text-center text-white/40">
                      <p>No booking found.</p>
                      <button
                        onClick={() => router.back()}
                        className="mt-2 inline-block text-sm text-accent hover:underline"
                      >
                        Go back to configure your booking
                      </button>
                    </div>
                  )}
              </div>

              <div className="glass-panel rounded-[2rem] p-8">
                <h2 className="text-2xl font-display font-bold text-white mb-6 flex items-center gap-3">
                  <span className="flex items-center justify-center w-8 h-8 rounded-full bg-white/10 text-white text-sm">
                    2
                  </span>
                  Contact Info
                </h2>
                <div className="grid md:grid-cols-2 gap-6">
                  <div className="space-y-2">
                    <label
                      htmlFor={`${fieldId}-email`}
                      className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                    >
                      Email
                    </label>
                    <input
                      id={`${fieldId}-email`}
                      autoComplete="email"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 font-display text-lg text-white placeholder-white/20 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all"
                      placeholder="hello@foxer.com"
                      type="email"
                      defaultValue={user?.email || ""}
                    />
                  </div>
                  <div className="space-y-2">
                    <label
                      htmlFor={`${fieldId}-mobile`}
                      className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                    >
                      Mobile Number
                    </label>
                    <input
                      id={`${fieldId}-mobile`}
                      autoComplete="tel"
                      className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 font-display text-lg text-white placeholder-white/20 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all"
                      placeholder="+63 900 000 0000"
                      type="tel"
                      defaultValue={user?.mobileNumber || ""}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Order Summary */}
            <div className="lg:col-span-4">
              <div className="sticky top-32 space-y-6">
                <div className="glass-card rounded-[2.5rem] p-6 border border-accent/20 shadow-glow-accent relative overflow-hidden">
                  <div className="absolute -top-20 -right-20 w-40 h-40 bg-accent/20 rounded-full blur-[50px] pointer-events-none" />

                  <div className="flex gap-4 mb-6">
                    <div className="h-24 w-24 rounded-2xl overflow-hidden shrink-0 border border-white/10">
                      {itemImage ? (
                        <img
                          alt={itemName}
                          className="h-full w-full object-cover"
                          src={itemImage}
                        />
                      ) : (
                        <div className="h-full w-full bg-white/5 flex items-center justify-center">
                          <span
                            className={`material-symbols-outlined text-3xl ${typeConfig.color}`}
                          >
                            {typeConfig.icon}
                          </span>
                        </div>
                      )}
                    </div>
                    <div>
                      <div
                        className={`text-[10px] font-bold mb-1 uppercase tracking-wider ${typeConfig.color}`}
                      >
                        {typeConfig.label}
                      </div>
                      <h3 className="font-display font-bold text-white text-lg leading-tight mb-1">
                        {itemName}
                      </h3>
                      <p className="text-text-muted text-sm">{providerName}</p>
                      {formattedDate && (
                        <p className="text-text-muted text-xs mt-1 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px]">
                            event
                          </span>
                          {formattedDate}
                        </p>
                      )}
                      <ServiceSessionsList
                        sessions={sessions}
                        className="mt-2"
                      />
                      {location && (
                        <p className="text-text-muted text-xs mt-1 flex items-center gap-1 line-clamp-1">
                          <span className="material-symbols-outlined text-[12px]">
                            location_on
                          </span>
                          {location}
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="border-t border-dashed border-white/20 pt-4">
                    <div className="flex justify-between items-end">
                      <span className="text-white font-bold font-display">
                        {due && due.amount < totalAmount
                          ? "Left to pay"
                          : "Total"}
                      </span>
                      <span className="text-3xl font-display font-bold text-accent text-shadow-glow">
                        {formatCurrency(amountToPay, payCurrency)}
                      </span>
                    </div>
                    {/* A display-only estimate in the viewer's own currency
                        for a PHP charge, never the amount charged. */}
                    {payCurrency === DEFAULT_CURRENCY &&
                      currency !== DEFAULT_CURRENCY && (
                        <p className="text-right text-xs text-text-muted mt-1">
                          ≈ {format(amountToPay)}
                        </p>
                      )}
                  </div>
                </div>

                <div className="bg-surface-highlight/30 rounded-3xl p-6 border border-white/5 flex items-start gap-4">
                  <div className="h-10 w-10 rounded-full bg-white/5 flex items-center justify-center shrink-0 text-primary-glow">
                    <span className="material-symbols-outlined">
                      shield_lock
                    </span>
                  </div>
                  <div>
                    <h4 className="text-white font-bold font-display text-sm mb-1">
                      When the Provider Is Paid
                    </h4>
                    <p className="text-xs text-text-muted leading-relaxed">
                      The provider is paid after the booking is completed, not at checkout.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </main>

      <footer className="bg-black pt-10 pb-10 border-t border-white/10">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row justify-between items-center gap-4">
            <div className="flex items-center gap-2">
              <span className="material-symbols-outlined text-white">
                explore
              </span>
              <span className="text-xl font-display font-bold text-white">
                FoxPassport
              </span>
            </div>
            <p className="text-xs text-gray-500 font-medium">
              © {new Date().getFullYear()} FoxPassport Inc. All rights reserved.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
