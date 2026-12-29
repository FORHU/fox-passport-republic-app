"use client";

import PageLoader from "@/shared/components/ui/PageLoader";
import React, { useState, useEffect, useId } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAsset } from "@/features/asset/hooks/useAsset";
import type { BackendAsset } from "@/shared/lib/api-types";
import {
  bookAsset,
  previewAssetBookingPrice,
} from "@/features/booking/api/bookings";
import { useAssetAvailability } from "@/features/booking/hooks/useAvailability";
import { useItemBookingStore } from "@/features/booking/store/useItemBookingStore";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { toast } from "sonner";
import { toastRequireLogin } from "@/shared/lib/toast";
import AvailabilityCalendar from "@/features/booking/components/AvailabilityCalendar";
import { ScheduleConflictWarning } from "@/shared/components/ui/ScheduleConflictWarning";
import { PriceSummary } from "@/features/booking/components/PriceSummary";
import { usePriceQuote } from "@/features/booking/hooks/usePriceQuote";
import { apiErrorCode, getApiErrorMessage } from "@/shared/lib/apiError";
import { chargedPeriods, rateUnit } from "@/shared/lib/rateUnit";
import { useScheduleConflicts } from "@/shared/hooks/useScheduleConflicts";
import { useCurrency } from "@/shared/providers/CurrencyProvider";
import LandingHeader from "@/shared/components/layout/LandingHeader";

const NO_RANGES: { startDate: string; endDate: string; bookedQty: number }[] =
  [];

export default function AssetBookingClient({ assetId }: { assetId: string }) {
  const router = useRouter();
  const { user, isAuthenticated, openLogin } = useAuthStore();
  const { setBookingDetails, setBookingId } = useItemBookingStore();
  const { format } = useCurrency();

  const assetQuery = useAsset(assetId);
  const asset: BackendAsset | null = assetQuery.data ?? null;
  // Only the first load shows the spinner — a revisit renders from cache.
  const isLoading = assetQuery.isPending;
  const availabilityQuery = useAssetAvailability(assetId);
  const bookedRanges = availabilityQuery.data?.bookedRanges ?? NO_RANGES;
  const totalQty = availabilityQuery.data?.totalQty ?? 0;
  const fieldId = useId();
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errors, setErrors] = useState<{
    dates?: string;
    times?: string;
    address?: string;
  }>({});

  // Form state
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  // Hourly gear is charged for the hours between pickup and return, so the
  // person says when (app#621). Other rates book whole days.
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [fulfillment, setFulfillment] = useState<"delivery" | "pickup">(
    "delivery",
  );
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [notes, setNotes] = useState("");
  useEffect(() => {
    if (assetQuery.isError) toast.error("Could not load equipment details.");
  }, [assetQuery.isError]);

  // Ensure end date is never before start date
  useEffect(() => {
    if (startDate && endDate && endDate < startDate) {
      setEndDate(startDate);
    }
  }, [startDate, endDate]);

  const scheduleConflicts = useScheduleConflicts(startDate, endDate);

  // Availability loads after the initial render, so a quantity bumped up
  // before it resolves needs to be pulled back down once the real stock
  // count (totalQty) is known.
  useEffect(() => {
    if (totalQty > 0 && quantity > totalQty) {
      setQuantity(totalQty);
    }
  }, [totalQty, quantity]);

  // `totalQty` is the owner's total physical stock of this item — asking for
  // more than that makes every date unavailable regardless of bookings,
  // which read as a broken/blurry calendar rather than "not enough stock".
  // Capping the stepper here stops that state from happening at all. `0`
  // means "not loaded yet", not "no stock", so it's treated as unbounded.
  const maxQty = totalQty > 0 ? totalQty : undefined;
  const hourly = asset?.billingRate === "hourly";
  const pickupAt =
    startDate && (!hourly || startTime)
      ? new Date(`${startDate}T${hourly ? startTime : "00:00"}:00`)
      : null;
  const returnAt =
    endDate && (!hourly || endTime)
      ? new Date(`${endDate}T${hourly ? `${endTime}:00` : "23:59:59"}`)
      : null;
  const timesBackwards =
    hourly && !!pickupAt && !!returnAt && returnAt <= pickupAt;
  const price = usePriceQuote(
    "asset",
    asset && pickupAt && returnAt && !timesBackwards
      ? {
          assetId: asset.id,
          startDate: pickupAt.toISOString(),
          endDate: returnAt.toISOString(),
          quantity,
        }
      : null,
    previewAssetBookingPrice,
  );
  const { quote } = price;
  // Without its times, hourly gear has no price yet; booking says what's missing.
  const datesPicked = !!pickupAt && !!returnAt && !timesBackwards;

  const imageUrl =
    asset?.images?.[0]?.url ?? asset?.images?.[0]?.imageUrl ?? null;

  const handleProceed = async () => {
    const newErrors: typeof errors = {};
    if (!startDate || !endDate)
      newErrors.dates = !startDate
        ? "Please select a pickup date."
        : "Please select a return date.";
    if (hourly && (!startTime || !endTime))
      newErrors.times = "Please choose a pickup and a return time.";
    else if (timesBackwards)
      newErrors.times = "The return time must be after the pickup time.";
    if (fulfillment === "delivery" && !deliveryAddress.trim())
      newErrors.address = "Please enter a delivery address.";
    if (Object.keys(newErrors).length > 0) {
      setErrors(newErrors);
      return;
    }
    setErrors({});
    if (!asset) return;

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
      const booking = await bookAsset({
        assetId: asset.id,
        startDate: quote.startAt,
        endDate: quote.endAt,
        quantity,
        fulfillmentType: fulfillment,
        deliveryAddress:
          fulfillment === "delivery" ? deliveryAddress.trim() : undefined,
        notes: notes.trim() || undefined,
        quotedTotal: quote.totalAmount,
        voucherCode: price.voucher.code ?? undefined,
      });

      setBookingDetails({
        itemType: "asset",
        itemId: String(asset.id),
        itemName: asset.name,
        itemImage: imageUrl,
        providerName: asset.ownerId ? `Owner #${asset.ownerId}` : "Provider",
        billingRate: quote.billingRate,
        pricePerUnit: quote.unitPrice,
        totalAmount: Number(booking.totalAmount),
        scheduledDate: startDate,
        location:
          fulfillment === "delivery" ? deliveryAddress.trim() : "Pickup",
      });
      setBookingId(booking.id);
      router.push("/booking/item-checkout");
    } catch (err) {
      // Nothing was booked: stay here and say why, since checkout would have
      // nothing to charge.
      if (price.handlePriceChanged(err)) return;
      const message = getApiErrorMessage(
        err,
        "This booking couldn't be made. Please try again.",
      );
      if (apiErrorCode(err) === "AVAILABILITY_CONFLICT") {
        setErrors((e) => ({ ...e, dates: message }));
        void availabilityQuery.refetch();
      }
      toast.error(message);
    } finally {
      setIsSubmitting(false);
    }
  };

  if (isLoading) {
    return <PageLoader label="Loading equipment details" />;
  }

  if (!asset) {
    return (
      <div className="min-h-screen bg-background bg-gradient-dark flex items-center justify-center text-center p-8">
        <div>
          <h2 className="text-2xl font-bold text-white mb-3">
            Equipment Not Found
          </h2>
          <Link
            href="/categories"
            className="px-6 py-3 rounded-xl bg-accent text-black font-bold hover:bg-accent/90 transition-colors"
          >
            Browse Equipment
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
              <span className="text-white/60">Equipment</span>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="text-accent font-semibold">{asset.name}</span>
            </div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <div className="flex items-center gap-2 mb-2">
                  <span className="px-3 py-1 bg-purple-400/20 border border-purple-400/30 rounded-full text-[10px] font-bold text-purple-400 uppercase tracking-widest">
                    Equipment Rental
                  </span>
                  {asset.condition && (
                    <span className="px-3 py-1 bg-white/5 border border-white/10 rounded-full text-[10px] font-bold text-white/50 uppercase tracking-widest">
                      {asset.condition}
                    </span>
                  )}
                </div>
                <h1 className="text-4xl md:text-5xl font-display font-bold text-white">
                  Rent Equipment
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
              {/* Rental Period */}
              <div className="glass-card rounded-[2rem] p-8 border border-white/10">
                <div className="flex items-center gap-3 mb-6">
                  <span className="material-symbols-outlined text-accent text-2xl">
                    date_range
                  </span>
                  <h3 className="text-xl font-display font-bold text-white">
                    Rental Period
                  </h3>
                </div>

                {/* Selected range summary */}
                {(startDate || endDate) && (
                  <div className="flex items-center gap-4 mb-4 px-4 py-3 bg-purple-400/5 border border-purple-400/20 rounded-xl">
                    <div className="flex-1 text-center">
                      <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">
                        Pickup
                      </p>
                      <p className="text-sm font-bold text-white">
                        {startDate
                          ? new Date(
                              startDate + "T00:00:00",
                            ).toLocaleDateString(undefined, {
                              month: "short",
                              day: "numeric",
                            })
                          : "—"}
                      </p>
                    </div>
                    <span className="material-symbols-outlined text-purple-400 text-[20px]">
                      arrow_forward
                    </span>
                    <div className="flex-1 text-center">
                      <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">
                        Return
                      </p>
                      <p className="text-sm font-bold text-white">
                        {endDate
                          ? new Date(endDate + "T00:00:00").toLocaleDateString(
                              undefined,
                              { month: "short", day: "numeric" },
                            )
                          : "—"}
                      </p>
                    </div>
                    {quote && (
                      <>
                        <div className="w-px h-8 bg-white/10" />
                        <div className="text-center">
                          <p className="text-[10px] text-white/40 uppercase tracking-wider mb-0.5">
                            Charged for
                          </p>
                          <p className="text-sm font-bold text-purple-400">
                            {chargedPeriods(quote.periods, quote.billingRate)}
                          </p>
                        </div>
                      </>
                    )}
                  </div>
                )}

                <AvailabilityCalendar
                  mode="range"
                  startValue={startDate}
                  endValue={endDate}
                  onStartChange={(d) => {
                    setStartDate(d);
                    setErrors((e) => ({ ...e, dates: undefined }));
                  }}
                  onEndChange={(d) => {
                    setEndDate(d);
                    if (d) setErrors((e) => ({ ...e, dates: undefined }));
                  }}
                  bookedRanges={bookedRanges}
                  loading={availabilityQuery.isLoading}
                  totalQty={totalQty || 99}
                  requestedQty={quantity}
                  accent="purple"
                />
                {errors.dates && (
                  <p className="text-xs text-red-400 mt-2 flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[13px]">
                      error
                    </span>
                    {errors.dates}
                  </p>
                )}
                {bookedRanges.length > 0 && (
                  <p className="text-[10px] text-white/30 mt-2 flex items-center gap-1">
                    <span className="material-symbols-outlined text-[12px] text-red-400">
                      info
                    </span>
                    Fully-booked dates shown in red — increasing quantity may
                    reveal more unavailable days
                  </p>
                )}
                {hourly && (
                  <div className="grid sm:grid-cols-2 gap-4 mt-4">
                    {(
                      [
                        ["start", "Pickup time", startTime, setStartTime],
                        ["end", "Return time", endTime, setEndTime],
                      ] as const
                    ).map(([key, label, value, set]) => (
                      <div key={key} className="space-y-2">
                        <label
                          htmlFor={`${fieldId}-${key}time`}
                          className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                        >
                          {label}
                        </label>
                        <input
                          id={`${fieldId}-${key}time`}
                          type="time"
                          value={value}
                          onChange={(e) => {
                            set(e.target.value);
                            setErrors((er) => ({ ...er, times: undefined }));
                          }}
                          className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 text-white focus:outline-none focus:border-purple-400 focus:ring-1 focus:ring-purple-400 transition-all scheme:dark"
                        />
                      </div>
                    ))}
                  </div>
                )}
                {(errors.times ||
                  (timesBackwards &&
                    "The return time must be after the pickup time.")) && (
                  <p
                    role="alert"
                    className="text-xs text-red-400 mt-2 flex items-center gap-1.5"
                  >
                    <span className="material-symbols-outlined text-[13px]">
                      error
                    </span>
                    {errors.times ||
                      "The return time must be after the pickup time."}
                  </p>
                )}
                <ScheduleConflictWarning conflicts={scheduleConflicts} />
              </div>

              {/* Fulfillment */}
              <div className="glass-card rounded-[2rem] p-8 border border-white/10 space-y-6">
                <div className="flex items-center gap-3 mb-2">
                  <span className="material-symbols-outlined text-accent text-2xl">
                    local_shipping
                  </span>
                  <h3 className="text-xl font-display font-bold text-white">
                    Fulfillment
                  </h3>
                </div>

                {/* Quantity — only worth a control when there's an actual
                    choice; a single-unit item has nothing to configure. */}
                {(maxQty === undefined || maxQty > 1) && (
                  <div className="flex items-center justify-between bg-black/20 px-4 py-3 rounded-xl border border-white/5">
                    <div className="flex items-center gap-2">
                      <span className="material-symbols-outlined text-accent text-[18px]">
                        inventory_2
                      </span>
                      <span className="text-sm font-bold text-white">
                        Quantity
                      </span>
                      {maxQty !== undefined && (
                        <span className="text-[10px] text-white/30">
                          ({maxQty} available)
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3">
                      <button
                        onClick={() => setQuantity(Math.max(1, quantity - 1))}
                        className="h-8 w-8 rounded-lg bg-surface-highlight text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          remove
                        </span>
                      </button>
                      <span className="text-lg font-bold text-white w-4 text-center">
                        {quantity}
                      </span>
                      <button
                        onClick={() =>
                          setQuantity((q) =>
                            maxQty !== undefined
                              ? Math.min(maxQty, q + 1)
                              : q + 1,
                          )
                        }
                        disabled={maxQty !== undefined && quantity >= maxQty}
                        className="h-8 w-8 rounded-lg bg-white text-black hover:bg-accent flex items-center justify-center transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-white"
                      >
                        <span className="material-symbols-outlined text-[16px]">
                          add
                        </span>
                      </button>
                    </div>
                  </div>
                )}

                <div className="flex bg-white/5 border border-white/10 rounded-2xl p-1.5">
                  <button
                    onClick={() => setFulfillment("delivery")}
                    className={`flex-1 py-3.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                      fulfillment === "delivery"
                        ? "bg-white/10 text-white shadow-inner"
                        : "text-white/40 hover:text-white/60"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      local_shipping
                    </span>
                    Delivery
                  </button>
                  <button
                    onClick={() => setFulfillment("pickup")}
                    className={`flex-1 py-3.5 rounded-xl text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                      fulfillment === "pickup"
                        ? "bg-white/10 text-white shadow-inner"
                        : "text-white/40 hover:text-white/60"
                    }`}
                  >
                    <span className="material-symbols-outlined text-[18px]">
                      store
                    </span>
                    Pickup
                  </button>
                </div>

                {fulfillment === "delivery" ? (
                  <div className="space-y-2">
                    <label
                      htmlFor={`${fieldId}-address`}
                      className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                    >
                      Delivery Address
                    </label>
                    <input
                      id={`${fieldId}-address`}
                      autoComplete="street-address"
                      type="text"
                      placeholder="Full address for delivery (Street, Barangay, City)"
                      value={deliveryAddress}
                      onChange={(e) => {
                        setDeliveryAddress(e.target.value);
                        if (e.target.value.trim())
                          setErrors((er) => ({ ...er, address: undefined }));
                      }}
                      className={`w-full bg-white/5 border rounded-xl px-5 py-4 text-white placeholder-white/20 focus:outline-none focus:ring-1 transition-all ${errors.address ? "border-red-400/60 focus:border-red-400 focus:ring-red-400/30" : "border-white/10 focus:border-accent focus:ring-accent"}`}
                    />
                    {errors.address && (
                      <p className="text-xs text-red-400 flex items-center gap-1.5">
                        <span className="material-symbols-outlined text-[13px]">
                          error
                        </span>
                        {errors.address}
                      </p>
                    )}
                  </div>
                ) : (
                  <div className="flex items-start gap-3 px-4 py-3 bg-white/5 rounded-xl border border-white/10">
                    <span className="material-symbols-outlined text-accent text-[18px] mt-0.5 shrink-0">
                      info
                    </span>
                    <p className="text-sm text-text-muted">
                      You&apos;ll pick up and return the equipment directly from
                      the owner&apos;s location. Coordinates will be shared
                      after booking is confirmed.
                    </p>
                  </div>
                )}

                <div className="space-y-2">
                  <label
                    htmlFor={`${fieldId}-notes`}
                    className="text-xs uppercase tracking-widest text-text-muted font-bold ml-1"
                  >
                    Additional Notes
                  </label>
                  <textarea
                    id={`${fieldId}-notes`}
                    placeholder="Gate codes, loading dock instructions, setup help needed, condition checks…"
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    className="w-full bg-white/5 border border-white/10 rounded-xl px-5 py-4 text-white placeholder-white/20 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-all resize-none h-28 outline-none"
                  />
                </div>
              </div>
            </div>

            {/* Right: Summary */}
            <div className="lg:col-span-4">
              <div className="sticky top-32 space-y-6">
                <div className="glass-card rounded-[2.5rem] overflow-hidden border border-white/10 shadow-glow">
                  <div className="relative h-48">
                    {imageUrl ? (
                      <img
                        alt={asset.name}
                        className="w-full h-full object-cover"
                        src={imageUrl}
                      />
                    ) : (
                      <div className="w-full h-full bg-surface-highlight/50 flex items-center justify-center">
                        <span className="material-symbols-outlined text-white/20 text-[64px]">
                          inventory_2
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-linear-to-t from-surface via-surface/50 to-transparent" />
                    <div className="absolute bottom-4 left-6 right-6">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-purple-400 text-black text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                          {asset.category ?? "Equipment"}
                        </span>
                      </div>
                      <h3 className="text-xl font-display font-bold text-white leading-tight">
                        {asset.name}
                      </h3>
                    </div>
                  </div>

                  <div className="p-6 space-y-4">
                    <div className="flex justify-between text-sm">
                      <span className="text-text-muted">Rate</span>
                      <span className="text-white font-medium">
                        {format(quote?.unitPrice ?? Number(asset.price ?? 0))} /{" "}
                        {rateUnit(asset.billingRate)}
                      </span>
                    </div>
                    <div className="flex justify-between text-sm">
                      <span className="text-text-muted">Quantity</span>
                      <span className="text-white font-medium">
                        {asset.billingRate === "flat"
                          ? `${quantity}, one price`
                          : `× ${quantity}`}
                      </span>
                    </div>
                    <PriceSummary
                      price={price}
                      priceLabel="Rental price"
                      waitingFor="Pick your dates to see the price."
                      vouchers
                    />
                  </div>

                  <div className="px-6 pb-6">
                    <button
                      disabled={isSubmitting || (datesPicked && !quote)}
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
                      Secure encrypted checkout · The owner is paid after the
                      booking is completed
                    </p>
                  </div>
                </div>

                <div className="rounded-3xl border border-purple-400/20 bg-white/3 overflow-hidden">
                  <div className="px-6 pt-6 pb-4 flex items-center gap-3 border-b border-purple-400/10">
                    <span className="material-symbols-outlined text-purple-400 text-2xl">
                      verified_user
                    </span>
                    <h4 className="text-white font-bold text-sm uppercase tracking-widest">
                      What Happens Next
                    </h4>
                  </div>
                  <div className="p-6 space-y-0">
                    {[
                      {
                        icon: "inventory_2",
                        title: "Owner Confirms",
                        desc: "They verify the gear is available for your selected dates.",
                      },
                      {
                        icon: "lock",
                        title: "You Pay FoxPassport",
                        desc: "The owner is paid after the booking is completed, not at checkout.",
                      },
                      {
                        icon: "where_to_vote",
                        title: "Confirm Receipt",
                        desc: "Once you receive the gear in good condition, confirm it here.",
                      },
                    ].map((step, i) => (
                      <div key={i} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div
                            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${i === 0 ? "bg-purple-400 text-black" : "bg-white/5 border border-white/10 text-white/40"}`}
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              {step.icon}
                            </span>
                          </div>
                          {i < 2 && (
                            <div className="w-px flex-1 bg-white/10 my-1.5" />
                          )}
                        </div>
                        <div className="pb-5">
                          <p
                            className={`text-sm font-bold mb-0.5 ${i === 0 ? "text-purple-400" : "text-white/70"}`}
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
