"use client";

import PageLoader from "@/shared/components/ui/PageLoader";
import React, { useState, useEffect, useMemo, useId } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useService } from "@/features/service/hooks/useService";
import type { BackendService } from "@/shared/lib/api-types";
import {
  bookService,
  previewServiceBookingPrice,
} from "@/features/booking/api/bookings";
import { useServiceAvailability } from "@/features/booking/hooks/useAvailability";

const NO_DATES: string[] = [];
import { useItemBookingStore } from "@/features/booking/store/useItemBookingStore";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { toast } from "sonner";
import { toastRequireLogin } from "@/shared/lib/toast";
import AvailabilityCalendar from "@/features/booking/components/AvailabilityCalendar";
import { ScheduleConflictWarning } from "@/shared/components/ui/ScheduleConflictWarning";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { PriceSummary } from "@/features/booking/components/PriceSummary";
import { usePriceQuote } from "@/features/booking/hooks/usePriceQuote";
import { apiErrorCode, getApiErrorMessage } from "@/shared/lib/apiError";
import { rateUnit } from "@/shared/lib/rateUnit";
import { useScheduleConflicts } from "@/shared/hooks/useScheduleConflicts";
import { useCurrency } from "@/shared/providers/CurrencyProvider";
import LandingHeader from "@/shared/components/layout/LandingHeader";
import { ServiceListingSummaryCard } from "@/features/service/components/ServiceListingSummaryCard";

export default function ServiceBookingClient({
  serviceId,
}: {
  serviceId: string;
}) {
  const router = useRouter();
  const { user, isAuthenticated, openLogin } = useAuthStore();
  const { setBookingDetails, setBookingId } = useItemBookingStore();
  const { format } = useCurrency();

  const serviceQuery = useService(serviceId);
  const service: BackendService | null = serviceQuery.data ?? null;
  // Only the first load shows the spinner — a revisit renders from cache.
  const isLoading = serviceQuery.isPending;
  const fieldId = useId();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{ dates?: string; location?: string }>(
    {},
  );

  // Form state
  const [bookingDates, setBookingDates] = useState<string[]>([]);
  const [callTime, setCallTime] = useState("18:00");
  const [durationHours, setDurationHours] = useState(3);
  const [guestCount, setGuestCount] = useState(50);
  const [eventLocation, setEventLocation] = useState("");
  const [projectNotes, setProjectNotes] = useState("");

  // The provider is one person: days they're booked on any of their services
  // are out, and so are the days either side of a booking in another city
  // (travel). Which travel days apply depends on where this event is, so
  // the calendar re-asks once the location stops changing.
  const [availabilityLocation, setAvailabilityLocation] = useState("");
  useEffect(() => {
    const timer = setTimeout(
      () => setAvailabilityLocation(eventLocation.trim()),
      500,
    );
    return () => clearTimeout(timer);
  }, [eventLocation]);
  const {
    data: availability,
    isLoading: availabilityLoading,
    refetch: refetchAvailability,
  } = useServiceAvailability(serviceId, availabilityLocation);
  const providerBookedDates = availability?.bookedDates ?? NO_DATES;
  const travelBlockedDates = availability?.travelBlockedDates ?? NO_DATES;
  // Days the provider marked themselves unavailable.
  const providerBlockedDates = availability?.blockedDates ?? NO_DATES;
  const bookedDates = useMemo(
    () =>
      [
        ...new Set([
          ...providerBookedDates,
          ...travelBlockedDates,
          ...providerBlockedDates,
        ]),
      ].sort(),
    [providerBookedDates, travelBlockedDates, providerBlockedDates],
  );
  useEffect(() => {
    if (serviceQuery.isError) toast.error("Could not load service details.");
  }, [serviceQuery.isError]);

  // A range check is close enough for a heads-up — service bookings pick
  // individual days, not a range, so this spans the earliest to latest
  // selected date rather than checking each one separately.
  const sortedBookingDates = [...bookingDates].sort();
  const scheduleConflicts = useScheduleConflicts(
    sortedBookingDates[0] ?? "",
    sortedBookingDates[sortedBookingDates.length - 1] ?? "",
  );

  // One booking is one stretch of time, from the first day's call time until
  // the hours needed on the last day. Until a booking can hold separate
  // sessions (api#857), it's refused when that stretch would charge for time
  // nobody asked for (app#621): an hourly service is one day, and several
  // days must follow each other.
  const firstDate = sortedBookingDates[0];
  const lastDate = sortedBookingDates[sortedBookingDates.length - 1];
  const sessionProblem = oneSessionProblem(
    sortedBookingDates,
    service?.billingRate,
  );
  const price = usePriceQuote(
    "service",
    service && firstDate && lastDate && callTime && !sessionProblem
      ? {
          serviceId: service.id,
          scheduledDate: new Date(`${firstDate}T${callTime}:00`).toISOString(),
          endDate: new Date(
            new Date(`${lastDate}T${callTime}:00`).getTime() +
              durationHours * 3600000,
          ).toISOString(),
        }
      : null,
    previewServiceBookingPrice,
  );
  const { quote } = price;

  const imageUrl =
    service?.images?.[0]?.url ?? service?.images?.[0]?.imageUrl ?? null;

  const handleProceed = async () => {
    const newErrors: typeof errors = {};
    if (bookingDates.length === 0)
      newErrors.dates = "Please select at least one date.";
    else if (sessionProblem) newErrors.dates = sessionProblem;
    if (!eventLocation.trim())
      newErrors.location = "Please enter the event location.";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});
    if (!service) return;

    if (!isAuthenticated) {
      toastRequireLogin("Please log in to complete your booking.");
      openLogin();
      return;
    }

    // Booking needs a verified email — the one check the API enforces. This
    // used to also require `identityVerified`, a flag nothing ever sets, so
    // every booking bounced to /kyc. Only an explicit `false` blocks here;
    // the API still has the final say.
    if (user?.isEmailVerified === false) {
      toast.error("Please verify your email address before booking.");
      router.push(
        `/kyc?next=${encodeURIComponent(window.location.pathname + window.location.search)}`,
      );
      return;
    }

    // Only a price the person has seen is booked.
    if (!quote) return;

    setIsSubmitting(true);
    try {
      const booking = await bookService({
        serviceId: service.id,
        scheduledDate: quote.startAt,
        endDate: quote.endAt,
        guestCount,
        location: eventLocation.trim(),
        notes: projectNotes.trim() || undefined,
        quotedTotal: quote.totalAmount,
        voucherCode: price.voucher.code ?? undefined,
      });

      setBookingDetails({
        itemType: "service",
        itemId: String(service.id),
        itemName: service.name,
        itemImage: imageUrl,
        providerName: service.ownerId
          ? `Provider #${service.ownerId}`
          : "Provider",
        billingRate: quote.billingRate,
        pricePerUnit: quote.unitPrice,
        totalAmount: Number(booking.totalAmount),
        scheduledDate: quote.startAt,
        location: eventLocation.trim(),
      });
      setBookingId(booking.id);
      router.push("/booking/item-checkout");
    } catch (err) {
      // Nothing was booked: a day just taken, a service its owner paused, a
      // new price, or no answer. Stay here and say why, since checkout would
      // have nothing to charge.
      if (price.handlePriceChanged(err)) return;
      const message = getApiErrorMessage(
        err,
        "This booking couldn't be made. Please try again.",
      );
      if (apiErrorCode(err) === "AVAILABILITY_CONFLICT") {
        setErrors((e) => ({ ...e, dates: message }));
        void refetchAvailability();
      }
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <PageLoader label="Loading service details" />;
  }

  // The owner can still open their own paused or unapproved service; nobody
  // can book it (the API refuses too).
  if (service && service.status && service.status !== "available") {
    return (
      <div className="min-h-screen bg-background bg-gradient-dark flex items-center justify-center text-center p-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-3">
            This service isn&apos;t currently offered
          </h2>
          <p className="text-text-muted mb-6">
            It&apos;s paused or waiting for approval, so it can&apos;t be booked
            right now.
          </p>
          <Link
            href="/categories"
            className="px-6 py-3 rounded-xl bg-accent text-black font-bold hover:bg-accent/90 transition-colors"
          >
            Browse Services
          </Link>
        </div>
      </div>
    );
  }

  if (!service) {
    return (
      <div className="min-h-screen bg-background bg-gradient-dark flex items-center justify-center text-center p-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-3">
            Service Not Found
          </h2>
          <Link
            href="/categories"
            className="px-6 py-3 rounded-xl bg-accent text-black font-bold hover:bg-accent/90 transition-colors"
          >
            Browse Services
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-background bg-gradient-dark text-text-main antialiased min-h-screen flex flex-col selection:bg-accent selection:text-black font-body">
      <LandingHeader />

      <main className="grow pt-20 sm:pt-32 pb-28 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          {/* Breadcrumb + heading */}
          <div className="mb-8">
            <div className="flex items-center gap-2 text-sm text-text-muted mb-4">
              <Link
                href="/categories"
                className="hover:text-white transition-colors"
              >
                Browse
              </Link>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="text-white/60">Services</span>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="text-accent font-semibold">{service.name}</span>
            </div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-3 py-1 bg-orange-400/20 border border-orange-400/30 rounded-full text-[10px] font-bold text-orange-400 uppercase tracking-widest">
                    Service Hire
                  </span>
                </div>
                <h1 className="text-4xl md:text-5xl font-display font-bold text-white">
                  Book This Service
                </h1>
              </div>
              <div className="flex items-center gap-4 bg-surface-highlight/30 px-6 py-3 rounded-full border border-white/5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-black text-xs font-bold">
                    1
                  </span>
                  <span className="text-sm font-bold text-white">
                    Configure
                  </span>
                </div>
                <div className="w-8 h-px bg-white/10"></div>
                <div className="flex items-center gap-2 opacity-40">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-white/10 text-white text-xs font-bold">
                    2
                  </span>
                  <span className="text-sm font-medium text-text-muted">
                    Pay
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 relative">
            {/* Left: Form */}
            <div className="lg:col-span-8 space-y-8">
              {/* Date & Time */}
              <div className="glass-card rounded-[2rem] p-8 border border-white/10">
                <div className="flex items-center gap-3 mb-6">
                  <span className="material-symbols-outlined text-accent text-2xl">
                    event
                  </span>
                  <h3 className="text-xl font-display font-bold text-white">
                    Schedule
                  </h3>
                </div>

                {/* Availability Calendar */}
                <div className="mb-6">
                  <div className="flex items-center justify-between mb-3">
                    {/* Names the calendar below, not a single field. */}
                    <p className="text-xs uppercase tracking-widest text-text-muted font-bold">
                      Event Date(s)
                    </p>
                    {bookingDates.length > 0 && (
                      <span className="text-xs font-bold text-orange-400 flex items-center gap-1">
                        <span className="material-symbols-outlined text-[14px]">
                          check_circle
                        </span>
                        {bookingDates.length === 1
                          ? new Date(
                              bookingDates[0] + "T00:00:00",
                            ).toLocaleDateString(undefined, {
                              weekday: "short",
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })
                          : `${bookingDates.length} dates selected`}
                      </span>
                    )}
                  </div>
                  <AvailabilityCalendar
                    mode="multi"
                    values={bookingDates}
                    onChange={(dates) => {
                      setBookingDates(dates);
                      if (dates.length > 0)
                        setErrors((e) => ({ ...e, dates: undefined }));
                    }}
                    bookedDates={bookedDates}
                    loading={availabilityLoading}
                    accent="orange"
                  />
                  {errors.dates && (
                    <p className="text-xs text-red-400 mt-2 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[13px]">
                        error
                      </span>
                      {errors.dates}
                    </p>
                  )}
                  {bookingDates.length > 1 && (
                    <div className="mt-3 flex flex-wrap gap-1.5">
                      {bookingDates.map((d) => (
                        <span
                          key={d}
                          className="flex items-center gap-1 px-2.5 py-1 bg-orange-400/10 border border-orange-400/20 rounded-full text-[10px] font-bold text-orange-400"
                        >
                          {new Date(d + "T00:00:00").toLocaleDateString(
                            undefined,
                            { month: "short", day: "numeric" },
                          )}
                          <button
                            onClick={() =>
                              setBookingDates((prev) =>
                                prev.filter((x) => x !== d),
                              )
                            }
                            className="text-orange-400/60 hover:text-orange-400"
                          >
                            <span className="material-symbols-outlined text-[12px]">
                              close
                            </span>
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                  {providerBookedDates.length > 0 && (
                    <p className="text-[10px] text-white/30 mt-2 flex items-center gap-1">
                      <span className="material-symbols-outlined text-[12px] text-red-400">
                        info
                      </span>
                      {providerBookedDates.length} date
                      {providerBookedDates.length !== 1 ? "s" : ""} already
                      booked — shown in red
                    </p>
                  )}
                  {travelBlockedDates.length > 0 && (
                    <p className="text-[10px] text-white/30 mt-1 flex items-start gap-1">
                      <span className="material-symbols-outlined text-[12px] text-red-400">
                        flight
                      </span>
                      <span>
                        {travelBlockedDates.length} more date
                        {travelBlockedDates.length !== 1 ? "s are" : " is"} kept
                        free for travel to or from a booking in another city.
                        {!availabilityLocation &&
                          " Add your event location below — if it's in the same city, they may open up."}
                      </span>
                    </p>
                  )}
                  {sessionProblem ? (
                    <InlineAlert tone="warning" className="mt-3">
                      {sessionProblem}
                    </InlineAlert>
                  ) : (
                    bookingDates.length > 1 && (
                      <InlineAlert tone="info" className="mt-3">
                        These days are booked as one stretch, from the first
                        day&apos;s call time to the end of the last day.
                      </InlineAlert>
                    )
                  )}
                  <ScheduleConflictWarning conflicts={scheduleConflicts} />
                </div>

                {/* Call Time */}
                <div className="space-y-2">
                  <label
                    htmlFor={`${fieldId}-calltime`}
                    className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                  >
                    Call Time
                    <span className="ml-2 text-[10px] text-text-muted normal-case font-normal">
                      (arrival & setup readiness)
                    </span>
                  </label>
                  <input
                    id={`${fieldId}-calltime`}
                    type="time"
                    value={callTime}
                    onChange={(e) => setCallTime(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 text-white focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all scheme:dark"
                  />
                </div>
              </div>

              {/* Duration & Guests */}
              <div className="glass-card rounded-[2rem] p-8 border border-white/10">
                <div className="flex items-center gap-3 mb-6">
                  <span className="material-symbols-outlined text-accent text-2xl">
                    tune
                  </span>
                  <h3 className="text-xl font-display font-bold text-white">
                    Scope
                  </h3>
                </div>
                <div className="grid sm:grid-cols-2 gap-6">
                  <div className="space-y-3">
                    <p className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1">
                      Hours Needed
                    </p>
                    <div className="flex items-center justify-between bg-black/20 p-3 rounded-2xl border border-white/5">
                      <button
                        type="button"
                        aria-label="Fewer hours"
                        onClick={() =>
                          setDurationHours(Math.max(1, durationHours - 1))
                        }
                        className="h-11 w-11 rounded-xl bg-surface-highlight text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          remove
                        </span>
                      </button>
                      <div className="text-center">
                        <span className="text-2xl font-bold font-display text-white">
                          {durationHours}
                        </span>
                        <span className="text-text-muted text-xs block">
                          hours
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="More hours"
                        onClick={() => setDurationHours(durationHours + 1)}
                        className="h-11 w-11 rounded-xl bg-white text-black hover:bg-accent flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          add
                        </span>
                      </button>
                    </div>
                  </div>
                  <div className="space-y-3">
                    <p
                      id={`${fieldId}-guests`}
                      className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                    >
                      Expected Guests
                    </p>
                    <div className="flex items-center justify-between bg-black/20 p-3 rounded-2xl border border-white/5">
                      <button
                        type="button"
                        aria-label="Decrease guests by 10"
                        onClick={() =>
                          setGuestCount(Math.max(1, guestCount - 10))
                        }
                        className="h-11 w-11 rounded-xl bg-surface-highlight text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          remove
                        </span>
                      </button>
                      <div
                        className="text-center"
                        role="status"
                        aria-labelledby={`${fieldId}-guests`}
                      >
                        <span className="text-2xl font-bold font-display text-white">
                          {guestCount}
                        </span>
                        <span className="text-text-muted text-xs block">
                          guests
                        </span>
                      </div>
                      <button
                        type="button"
                        aria-label="Increase guests by 10"
                        onClick={() => setGuestCount(guestCount + 10)}
                        className="h-11 w-11 rounded-xl bg-white text-black hover:bg-accent flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          add
                        </span>
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              {/* Location & Project Brief */}
              <div className="glass-card rounded-[2rem] p-8 border border-white/10 space-y-6">
                <div className="flex items-center gap-3 mb-2">
                  <span className="material-symbols-outlined text-accent text-2xl">
                    location_on
                  </span>
                  <h3 className="text-xl font-display font-bold text-white">
                    Details
                  </h3>
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor={`${fieldId}-location`}
                    className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                  >
                    Event Location / Venue
                  </label>
                  <input
                    id={`${fieldId}-location`}
                    type="text"
                    placeholder="Street, Barangay, City or Venue Name"
                    value={eventLocation}
                    onChange={(e) => {
                      setEventLocation(e.target.value);
                      if (e.target.value.trim())
                        setErrors((er) => ({ ...er, location: undefined }));
                    }}
                    className={`w-full bg-white/5 border rounded-xl px-5 py-4 text-white placeholder-white/20 focus:outline-none focus:ring-1 transition-all ${errors.location ? "border-red-400/60 focus:border-red-400 focus:ring-red-400/30" : "border-white/10 focus:border-accent focus:ring-accent"}`}
                  />
                  {errors.location && (
                    <p className="text-xs text-red-400 flex items-center gap-1.5">
                      <span className="material-symbols-outlined text-[13px]">
                        error
                      </span>
                      {errors.location}
                    </p>
                  )}
                </div>
                <div className="space-y-2">
                  <label
                    htmlFor={`${fieldId}-brief`}
                    className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                  >
                    Project Brief / Special Requests
                  </label>
                  <textarea
                    id={`${fieldId}-brief`}
                    placeholder="Set style, song requests, vibe direction, dietary restrictions, specific requirements…"
                    value={projectNotes}
                    onChange={(e) => setProjectNotes(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 text-white placeholder-white/20 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all resize-none h-32 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Right: Summary */}
            <div className="lg:col-span-4">
              <div className="sticky top-32 space-y-6">
                <ServiceListingSummaryCard
                  name={service.name}
                  category={service.category ?? "Service"}
                  imageUrl={imageUrl}
                  rateLabel={`${format(quote?.unitPrice ?? Number(service.price ?? 0))} / ${rateUnit(service.billingRate)}`}
                  footer={
                    <>
                      <button
                        disabled={
                          isSubmitting || (bookingDates.length > 0 && !quote)
                        }
                        onClick={handleProceed}
                        className="w-full rounded-xl bg-accent py-4 text-black font-bold text-lg transition-all active:scale-95 flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        {isSubmitting ? (
                          <>
                            <span className="h-5 w-5 rounded-full border-2 border-black/20 border-t-black animate-spin" />{" "}
                            Creating booking…
                          </>
                        ) : (
                          <>
                            Proceed to Payment{" "}
                            <span className="material-symbols-outlined">
                              arrow_forward
                            </span>
                          </>
                        )}
                      </button>
                      <p className="text-center text-[10px] text-text-muted mt-3">
                        <span className="material-symbols-outlined text-[12px] align-middle mr-1">
                          lock
                        </span>
                        Secure encrypted checkout · Payment held safely until
                        confirmed
                      </p>
                    </>
                  }
                >
                  <div className="flex justify-between text-sm">
                    <span className="text-text-muted">Guests</span>
                    <span className="text-white font-medium">{guestCount}</span>
                  </div>
                  <PriceSummary
                    price={price}
                    priceLabel="Service price"
                    waitingFor="Pick a date to see the price."
                    vouchers
                  />
                </ServiceListingSummaryCard>

                <div className="rounded-3xl border border-orange-400/20 bg-white/3 overflow-hidden">
                  <div className="px-6 pt-6 pb-4 flex items-center gap-3 border-b border-orange-400/10">
                    <span className="material-symbols-outlined text-orange-400 text-2xl">
                      verified_user
                    </span>
                    <h4 className="text-white font-bold text-sm uppercase tracking-widest">
                      What Happens Next
                    </h4>
                  </div>
                  <div className="p-6 space-y-0">
                    {[
                      {
                        icon: "assignment_turned_in",
                        title: "Provider Reviews",
                        desc: "They confirm your project brief and lock in your date.",
                      },
                      {
                        icon: "lock",
                        title: "Payment Held Safely",
                        desc: "Funds are secured — the provider cannot access them yet.",
                      },
                      {
                        icon: "where_to_vote",
                        title: "Confirm Their Arrival",
                        desc: "On event day, tap Confirm Arrival to release payment.",
                      },
                    ].map((step, i) => (
                      <div key={i} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div
                            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${i === 0 ? "bg-orange-400 text-black" : "bg-white/5 border border-white/10 text-white/40"}`}
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {step.icon}
                            </span>
                          </div>
                          {i < 2 && (
                            <div className="w-px flex-1 bg-white/10 my-1.5" />
                          )}
                        </div>
                        <div className={`pb-5 ${i < 2 ? "" : ""}`}>
                          <p
                            className={`text-sm font-bold mb-0.5 ${i === 0 ? "text-orange-400" : "text-white/70"}`}
                          >
                            {step.title}
                          </p>
                          <p className="text-xs text-white/35 leading-relaxed">
                            {step.desc}
                          </p>
                        </div>
                      </div>
                    ))}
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

const DAY_MS = 86_400_000;

/**
 * Why these days can't be one booking of a service at this rate, or null
 * (app#621). Dates are `YYYY-MM-DD`, sorted.
 */
export function oneSessionProblem(
  dates: readonly string[],
  billingRate?: string | null,
): string | null {
  if (dates.length < 2) return null;
  if (billingRate === "hourly") {
    return "An hourly service is booked for one day at a time. For another day, make another booking.";
  }
  const inARow = dates.every(
    (d, i) =>
      i === 0 || Date.parse(`${d}T00:00:00Z`) - Date.parse(`${dates[i - 1]}T00:00:00Z`) === DAY_MS,
  );
  return inARow
    ? null
    : "Days with a gap between them can't be one booking yet. Choose days in a row, or make a booking for each.";
}
