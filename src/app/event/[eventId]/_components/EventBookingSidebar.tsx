"use client";

import React from "react";
import { useRouter } from "next/navigation";
import { Money } from "@/shared/components/ui/Money";
import { packageBillingLabel } from "@/shared/lib/packageBilling";
import { useAuthStore, type BookingSummary } from "@/shared/auth/useAuthStore";
import { signInThen, signUpThen } from "@/shared/auth/returnTo";
import type { BookingWindow } from "@/features/event/utils/bookingWindow";
import { useBookingOpening } from "@/features/event/hooks/useBookingOpening";

export interface EventBookingSidebarProps {
  eventId: string;
  /** The API's estimate, platform fee included. */
  price: number;
  /** The platform fee inside `price`, or null when unknown (added at checkout). */
  platformFee?: number | null;
  /** `per_event`: one price for the whole event, its fees inside (api#858). */
  billing?: string | null;
  isPreview?: boolean;
  onCustomExperienceClick: () => void;
  /** Shown beside the sign-up form when a signed-out visitor reserves. */
  bookingSummary?: BookingSummary;
  /** The package's booking windows (api#675); none set: open to all. */
  bookingWindow?: BookingWindow;
}

export function EventBookingSidebar({
  eventId,
  price,
  platformFee = null,
  billing,
  isPreview = false,
  onCustomExperienceClick,
  bookingSummary,
  bookingWindow,
}: EventBookingSidebarProps) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);

  // When booking opens for this viewer (api#675), the same rule and words as
  // the mobile app; the API still decides.
  const { notice: openingNotice, notOpenYet } =
    useBookingOpening(bookingWindow);
  // `price` already carries the fee when the API priced it, so the package
  // line is the remainder and the total is `price` itself — never fee + fee.
  const packageAmount = platformFee === null ? price : price - platformFee;

  // /booking is protected: signed out, sign in here and resume after, rather
  // than being bounced to the landing page by proxy.ts.
  const handleReserve = () => {
    if (notOpenYet) return;
    const path = `/booking/config?templateId=${eventId}`;
    if (user) router.push(path);
    else if (bookingSummary) signUpThen(path, bookingSummary);
    else signInThen(path);
  };

  return (
    <>
      {/* Mobile Sticky Booking Bar (docked at bottom for small phones) */}
      {!isPreview && (
        <div
          className="sm:hidden fixed bottom-5 left-4 right-4 z-40 flex items-center justify-between px-5 py-3 rounded-2xl"
          style={{
            background: "rgba(18,18,24,0.92)",
            backdropFilter: "blur(20px)",
            border:
              "1px solid color-mix(in srgb, var(--color-white) 10%, transparent)",
            boxShadow: "0 20px 50px rgba(0,0,0,0.5)",
          }}
        >
          <div>
            <p className="text-[10px] text-white/40 font-bold uppercase tracking-wider">
              Est. total
            </p>
            <p className="text-xl font-display font-bold text-accent">
              {price > 0 ? <Money amount={price} /> : "Price on request"}
            </p>
            {openingNotice && (
              <p
                role="status"
                className="mt-1 max-w-[14rem] text-[10px] leading-snug text-white/70"
              >
                {openingNotice}
              </p>
            )}
          </div>
          <button
            onClick={handleReserve}
            disabled={notOpenYet}
            title={notOpenYet ? (openingNotice ?? undefined) : undefined}
            className="px-6 py-3 rounded-full bg-accent text-black font-bold text-sm cursor-pointer shadow-[0_4px_16px_rgba(196,232,90,0.35)] disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none"
          >
            Reserve
          </button>
        </div>
      )}

      {/* Desktop Sticky Widget */}
      <div className="relative">
        <div className="sticky top-24">
          <div className="glass-card rounded-2xl border border-white/10 p-6 shadow-glow relative overflow-hidden bg-surface-highlight/30">
            <div className="absolute top-0 right-0 w-32 h-32 bg-accent/10 rounded-full blur-2xl pointer-events-none" />
            <div className="mb-6 relative z-10">
              {price > 0 ? (
                <>
                  <span className="text-2xl font-display font-bold text-white">
                    <Money amount={price} />
                  </span>
                  <span className="text-sm text-text-muted">
                    {" "}
                    {packageBillingLabel(billing)} · est.
                  </span>
                </>
              ) : (
                <span className="text-sm text-text-muted">
                  Price on request
                </span>
              )}
            </div>

            {isPreview ? (
              <div className="w-full rounded-xl border border-dashed border-white/15 py-3.5 text-white/30 text-sm font-bold text-center mb-4 relative z-10">
                Booking available after publishing
              </div>
            ) : (
              <>
                {openingNotice && (
                  <p
                    role="status"
                    className="mb-4 relative z-10 rounded-xl border border-white/10 bg-white/5 px-4 py-3 text-sm text-white/80"
                  >
                    {openingNotice}
                  </p>
                )}
                <button
                  onClick={handleReserve}
                  disabled={notOpenYet}
                  className="w-full btn-neon rounded-xl bg-accent py-3.5 text-black font-bold text-lg transition-all active:scale-95 mb-4 relative z-10 cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100"
                >
                  Reserve
                </button>
                <button
                  onClick={onCustomExperienceClick}
                  className="w-full rounded-xl border border-white/20 py-3.5 text-white font-bold text-sm hover:bg-white hover:text-black transition-all active:scale-95 mb-4 relative z-10 flex items-center justify-center gap-2 group cursor-pointer"
                >
                  <span className="material-symbols-outlined text-accent group-hover:text-black transition-colors">
                    design_services
                  </span>
                  Design Custom Experience
                </button>
                <p className="text-center text-xs text-text-muted mb-6 relative z-10">
                  You won&apos;t be charged yet
                </p>
              </>
            )}

            {price > 0 && billing !== "per_event" && (
              <>
                <div className="space-y-3 text-sm text-gray-300 relative z-10 pb-4">
                  <div className="flex justify-between">
                    <span>Package estimate</span>
                    <span>
                      <Money amount={packageAmount} />
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>Service fee</span>
                    <span>
                      {platformFee === null ? (
                        <span className="text-white/40">Added at checkout</span>
                      ) : (
                        <Money amount={platformFee} />
                      )}
                    </span>
                  </div>
                </div>
                <div className="h-px bg-white/10 mb-4 relative z-10" />
                <div className="flex justify-between items-center text-white font-bold text-lg relative z-10">
                  <span>Total</span>
                  <span>
                    <Money amount={price} />
                  </span>
                </div>
              </>
            )}
          </div>
        </div>
      </div>
    </>
  );
}
