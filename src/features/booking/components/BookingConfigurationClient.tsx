"use client";

import React, {
  useState,
  useEffect,
  useMemo,
  useRef,
  type ReactNode,
} from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useCheckoutStore } from "@/features/booking/store/useCheckoutStore";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { useQuery } from "@tanstack/react-query";
import {
  bookFromTemplate,
  previewPackagePrice,
  getPublicTemplate,
  saveBookingVisibility,
} from "@/features/booking/api/bookings";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { PriceSummary } from "@/features/booking/components/PriceSummary";
import { usePriceQuote } from "@/features/booking/hooks/usePriceQuote";
import { publicEventsOn } from "@/features/booking/lib/publicEvents";
import { withdrawnPackageItems } from "@/features/booking/lib/supplierWithdrawal";
import {
  PRIVATE,
  fits,
  roomFor,
  toPayload,
  type EventVisibility,
} from "@/features/booking/lib/visibility";
import { WhoCanCome } from "@/features/booking/components/visibility/WhoCanCome";
import { VisibilitySummaryRow } from "@/features/booking/components/visibility/VisibilitySummaryRow";
import { useTemplateAvailability } from "@/features/booking/hooks/useAvailability";
import DateRangePicker from "@/shared/components/ui/DateRangePicker";
import { toast } from "sonner";
import { toastRequireLogin } from "@/shared/lib/toast";
import WaitlistButton from "@/features/booking/components/WaitlistButton";
import { getDashboardPath } from "@/shared/lib/dashboard-path";
import { Money } from "@/shared/components/ui/Money";
import { LOGO_SRC } from "@/shared/lib/assets";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { GuestList } from "@/features/booking/components/guests/GuestList";
import { useUnsavedGuestsStore } from "@/features/booking/store/useUnsavedGuestsStore";
import type { GuestInput } from "@/features/booking/types/booking.types";

const NO_DATES: string[] = [];

/** Who "Ask the Event Foxer" talks to, about which package. */
export interface AskEventFoxerTarget {
  foxer: { id: string; name?: string | null; imgId?: string | null };
  templateId: string;
  templateName: string;
}

/**
 * `renderAskEventFoxer` is the chat button for a full event. It is passed in
 * from the app layer (`app/booking/config/_components`), since this feature
 * may not import `messages` itself.
 */
export default function BookingConfigurationClient({
  renderAskEventFoxer,
}: {
  renderAskEventFoxer?: (target: AskEventFoxerTarget) => ReactNode;
} = {}) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const templateId = searchParams.get("templateId");
  const { venueName, venueImage, guestCount, setConfig, setDraftIds } =
    useCheckoutStore();
  const { user, isAuthenticated, openLogin } = useAuthStore();
  const [isCreatingBooking, setIsCreatingBooking] = useState(false);
  const templateQuery = useQuery({
    queryKey: ["public-template", templateId],
    queryFn: () => getPublicTemplate(templateId!),
    enabled: !!templateId,
  });
  const template: any = templateQuery.data ?? null;
  // Only the first load shows the spinner — a revisit renders from cache.
  const isLoadingTemplate = !!templateId && templateQuery.isPending;

  useEffect(() => {
    if (templateQuery.isError) toast.error("Could not load event details.");
  }, [templateQuery.isError]);

  // Declared before the derived totals below, which read it — it used to sit
  // further down, so a template with optional items hit it in its temporal
  // dead zone and threw on render.
  const [excludedItemIds, setExcludedItemIds] = useState<Set<string>>(
    new Set(),
  );

  const dashboardPath = getDashboardPath(user);

  // Derived template values
  const templateName = template?.name || venueName || "Event Package";
  const templateCategory = template?.category
    ? template.category.charAt(0).toUpperCase() +
      template.category.slice(1).toLowerCase().replace(/_/g, " ")
    : "Event";
  const templateImage = template?.images?.[0]?.url || venueImage;
  const templateLocation =
    [template?.targetCity, template?.targetState].filter(Boolean).join(", ") ||
    "Location TBD";
  // The API's price for one day, shown until the dates are picked; from then
  // on the quote below is the only price on the page.
  const oneDayTotal = Number(template?.estimatedTotal ?? 0);
  const currentAttendees = template?.currentAttendees ?? 0;
  const withdrawnItems = withdrawnPackageItems(template);
  const withdrawnOptionalItems = withdrawnItems.filter(
    (item) => !item.required,
  );
  const withdrawnRequiredItems = withdrawnItems.filter((item) => item.required);
  const isFull =
    template?.maxAttendees != null && currentAttendees >= template.maxAttendees;
  // Full is the Event Foxer's number, not the venue's: they can raise it in
  // Event Studio, so a full event offers a chat with them next to the waitlist.
  const eventFoxer =
    template?.owner?.id && template.owner.id !== user?.id
      ? template.owner
      : null;

  // Collect all optional items from the template
  const optionalAssets: any[] = (template?.templateAssets ?? []).filter(
    (ta: any) => ta.isOptional && !ta.supplierWithdrawnAt,
  );
  const optionalServices: any[] = (template?.templateServices ?? []).filter(
    (ts: any) => ts.isOptional && !ts.supplierWithdrawnAt,
  );
  // The venue is never optional (api#477), whatever an older line says, so it
  // is never offered for removal.
  const allOptionalItems: any[] = [
    ...optionalAssets.map((ta) => ({
      ...ta,
      _type: "asset",
      label: ta.asset?.name ?? "Gear",
    })),
    ...optionalServices.map((ts) => ({
      ...ts,
      _type: "service",
      label: ts.service?.name ?? "Service",
    })),
  ];

  const includedServices: any[] =
    template?.templateServices
      ?.filter((ts: any) => !ts.isOptional && !ts.supplierWithdrawnAt)
      .slice(0, 4) ?? [];

  const [guests, setGuests] = useState(2);
  // Who is coming, picked while booking (optional). Saved once the booking
  // exists, since booking from a template takes no guests (mobile#559).
  const [guestList, setGuestList] = useState<GuestInput[]>([]);
  const guestListTooLong = guestList.length > guests;
  // Who can come (mobile#561), while public events are on. Only a package
  // booking is made on this page, so only then is it asked.
  const asksWho = !!templateId && publicEventsOn();
  const [visibility, setVisibility] = useState<EventVisibility>(PRIVATE);
  const room = roomFor(guests, guestList.length);
  const visibilityFits = !asksWho || fits(visibility, room);
  // A public event asks the venue owner first; it's paid once they agree.
  const sendsRequest = asksWho && visibility.isPublic;
  const whoRef = useRef<HTMLDivElement>(null);
  // The booking made for these choices, kept if its request couldn't be sent.
  const bookedFor = useRef<{ key: string; bookingId: string } | null>(null);
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const { data: availability, isLoading: availabilityLoading } =
    useTemplateAvailability(templateId ?? undefined);
  const bookedDates = availability?.bookedDates ?? NO_DATES;
  // The package's booked days, its venue's taken or blocked days and the
  // Event Foxer's days off: red and unpickable in the calendar.
  const unavailableDates = useMemo(() => new Set(bookedDates), [bookedDates]);
  const [dateError, setDateError] = useState("");

  // From 18:00 on the first day until midnight after the last. The price is
  // asked for, and booked with, exactly these times.
  const price = usePriceQuote(
    "package",
    templateId && template && startDate
      ? {
          templateId,
          startAt: new Date(`${startDate}T18:00:00`).toISOString(),
          endAt: new Date(
            new Date(`${endDate || startDate}T18:00:00`).getTime() +
              6 * 3600000,
          ).toISOString(),
          excludedAssetIds: optionalAssets
            .filter((ta) => excludedItemIds.has(ta.id))
            .map((ta) => ta.id as string),
          excludedServiceIds: optionalServices
            .filter((ts) => excludedItemIds.has(ts.id))
            .map((ts) => ts.id as string),
        }
      : null,
    previewPackagePrice,
  );
  const { quote } = price;
  const optionalPrice = new Map(
    quote?.optionalItems.map((item) => [item.id, item.totalAmount]),
  );
  // A per-event price is the same with or without the optional items (api#858).
  const isEventPrice = template?.billing === "per_event";
  const saved = quote ? quote.fullTotalAmount - quote.totalAmount : 0;

  useEffect(() => {
    if (guestCount) setGuests(guestCount);
  }, [guestCount]);

  return (
    <div className="bg-background bg-gradient-dark text-text-main antialiased min-h-screen flex flex-col selection:bg-accent selection:text-black font-body">
      <header className="fixed top-6 left-0 right-0 z-50 transition-all duration-300">
        <div className="mx-auto max-w-7xl px-4">
          <div className="glass-panel rounded-full px-4 sm:px-6 h-14 sm:h-20 flex items-center justify-between shadow-2xl hover:bg-black/40 transition-colors duration-500">
            <Link
              href="/"
              className="flex items-center gap-2 sm:gap-3 group cursor-pointer"
            >
              <div className="flex h-8 w-8 sm:h-10 sm:w-10 items-center justify-center overflow-hidden group-hover:scale-110 transition-transform duration-300">
                <Image
                  src={LOGO_SRC}
                  alt="FoxPassport Logo"
                  width={40}
                  height={40}
                  className="object-contain"
                  priority
                />
              </div>
              <h2 className="text-lg sm:text-2xl font-display font-bold tracking-tight text-white group-hover:text-accent transition-colors">
                FoxPassport
              </h2>
            </Link>
            <nav className="hidden md:flex items-center gap-2 bg-black/20 p-1.5 rounded-full border border-white/5">
              <Link
                href="/"
                className="px-6 py-2.5 rounded-full text-sm font-medium text-white/70 hover:text-white hover:bg-white/10 transition-all hover:scale-105"
              >
                Explore
              </Link>
              <Link
                href="/booking"
                className="px-6 py-2.5 rounded-full text-sm font-bold text-black bg-accent hover:bg-accent/90 transition-all transform hover:-translate-y-0.5"
              >
                Bookings
              </Link>
              <Link
                href="/republic"
                className="px-6 py-2.5 rounded-full text-sm font-medium text-white/70 hover:text-white hover:bg-white/10 transition-all hover:scale-105"
              >
                Community
              </Link>
            </nav>
            <div className="flex items-center gap-4">
              <div className="hidden sm:flex items-center gap-2 text-sm font-medium text-text-muted">
                <span className="h-2 w-2 rounded-full bg-green-500 animate-pulse"></span>
                <span>Online</span>
              </div>
              <div
                className="h-10 w-10 rounded-full border border-white/10 overflow-hidden cursor-pointer hover:border-accent transition-colors"
                onClick={() => router.push(dashboardPath)}
              >
                {user?.imgId ? (
                  <img
                    alt="User"
                    className="h-full w-full object-cover"
                    src={user.imgId}
                  />
                ) : (
                  <div className="h-full w-full flex items-center justify-center bg-accent text-black font-bold text-sm">
                    {user?.name?.charAt(0)?.toUpperCase() ?? "U"}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="grow pt-24 sm:pt-32 pb-28 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <div className="flex items-center gap-2 text-sm text-text-muted mb-4">
              <Link href="/" className="hover:text-white transition-colors">
                Explore
              </Link>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="hover:text-white transition-colors">
                {templateCategory}
              </span>
              <span className="material-symbols-outlined text-[14px]">
                chevron_right
              </span>
              <span className="text-accent font-semibold">
                {isLoadingTemplate ? "…" : templateName}
              </span>
            </div>
            <div className="flex flex-col md:flex-row md:items-end justify-between gap-6">
              <div>
                <h1 className="text-2xl sm:text-4xl md:text-5xl font-display font-bold text-white mb-2">
                  Secure Your Spot
                </h1>
                <p className="text-text-muted">
                  Customize your experience and get ready for the core memory.
                </p>
              </div>
              <div className="flex items-center gap-4 bg-surface-highlight/30 px-6 py-3 rounded-full border border-white/5">
                <div className="flex items-center gap-2">
                  <span className="flex h-6 w-6 items-center justify-center rounded-full bg-accent text-black text-xs font-bold">
                    1
                  </span>
                  <span className="text-sm font-bold text-white">Config</span>
                </div>
                <div className="w-8 h-px bg-white/10"></div>
                <div className="flex items-center gap-2 opacity-50">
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
            <div className="lg:col-span-8 space-y-8">
              {isFull ? (
                <div className="glass-card rounded-2xl sm:rounded-[2rem] p-3 sm:p-8 border border-yellow-400/20 text-center">
                  <div className="flex flex-col items-center gap-4 py-8">
                    <span className="material-symbols-outlined text-yellow-400 text-4xl sm:text-5xl">
                      hourglass_empty
                    </span>
                    <h3 className="text-lg sm:text-2xl font-display font-bold text-white">
                      This event is at capacity
                    </h3>
                    <p className="text-text-muted max-w-md">
                      All spots are currently filled. You can check the waitlist
                      {eventFoxer
                        ? ", or ask the Event Foxer whether they can make room."
                        : "."}
                    </p>
                  </div>
                </div>
              ) : (
                <>
                  {/* Calendar Section */}
                  <div className="glass-card rounded-2xl sm:rounded-[2rem] p-3 sm:p-8 border border-white/10">
                    <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-6">
                      <span className="material-symbols-outlined text-accent text-lg sm:text-2xl">
                        calendar_month
                      </span>
                      <h3 className="text-base sm:text-xl font-display font-bold text-white">
                        Select Date & Time
                      </h3>
                    </div>

                    {/* Date picker */}
                    <div className="mb-6">
                      <div className="flex items-center justify-between mb-3">
                        {/* Names the calendar below, not a single field. */}
                        <p className="text-xs uppercase tracking-widest text-text-muted font-bold">
                          Event Date(s)
                        </p>
                        {startDate && endDate && (
                          <span className="text-xs font-bold text-accent flex items-center gap-1">
                            <span className="material-symbols-outlined text-[14px]">
                              check_circle
                            </span>
                            {new Date(
                              startDate + "T00:00:00",
                            ).toLocaleDateString(undefined, {
                              weekday: "short",
                              month: "long",
                              day: "numeric",
                              year: "numeric",
                            })}
                            {" — "}
                            {new Date(endDate + "T00:00:00").toLocaleDateString(
                              undefined,
                              {
                                weekday: "short",
                                month: "long",
                                day: "numeric",
                                year: "numeric",
                              },
                            )}
                          </span>
                        )}
                      </div>
                      <DateRangePicker
                        startDate={startDate}
                        endDate={endDate}
                        onStartChange={(d) => {
                          setStartDate(d);
                          setDateError("");
                        }}
                        onEndChange={(d) => {
                          setEndDate(d);
                          setDateError("");
                        }}
                        errors={dateError ? { dates: dateError } : undefined}
                        startLabel="Check-in"
                        endLabel="Checkout"
                        disabledDates={unavailableDates}
                        loading={availabilityLoading}
                      />
                      {bookedDates.length > 0 && (
                        <p className="text-[10px] text-white/30 mt-2 flex items-center gap-1">
                          <span className="material-symbols-outlined text-[12px] text-red-400">
                            info
                          </span>
                          {bookedDates.length} date
                          {bookedDates.length !== 1 ? "s" : ""} unavailable —
                          shown in red
                        </p>
                      )}
                    </div>
                  </div>

                  {/* Guests Section */}
                  <div className="glass-card rounded-2xl sm:rounded-[2rem] p-3 sm:p-8 border border-white/10">
                    <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-6">
                      <span className="material-symbols-outlined text-accent text-lg sm:text-2xl">
                        group
                      </span>
                      <h3 className="text-base sm:text-xl font-display font-bold text-white">
                        Who&apos;s Coming?
                      </h3>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 bg-black/20 p-3 sm:p-4 rounded-2xl border border-white/5">
                      <div className="flex items-center gap-3 sm:gap-4">
                        <div className="h-9 w-9 sm:h-12 sm:w-12 shrink-0 rounded-full bg-surface-highlight flex items-center justify-center text-white">
                          <span className="material-symbols-outlined text-[18px] sm:text-base">
                            person
                          </span>
                        </div>
                        <div>
                          <p className="text-sm sm:text-base font-bold text-white">
                            Total Guests
                          </p>
                          <p className="text-xs sm:text-sm text-text-muted">
                            The package price is the same for any number of
                            guests
                          </p>
                        </div>
                      </div>
                      <div className="flex items-center gap-3 sm:gap-4 bg-surface rounded-full p-1 border border-white/10 self-center sm:self-auto">
                        <button
                          type="button"
                          aria-label="Decrease guests"
                          onClick={() => setGuests(Math.max(1, guests - 1))}
                          className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-surface-highlight text-white hover:bg-white/10 flex items-center justify-center transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                            remove
                          </span>
                        </button>
                        <input
                          type="number"
                          aria-label="Total guests"
                          min={1}
                          inputMode="numeric"
                          value={guests}
                          onChange={(e) => {
                            const value = Number(e.target.value);
                            if (Number.isNaN(value)) return;
                            setGuests(Math.max(1, Math.floor(value)));
                          }}
                          onBlur={(e) => {
                            if (e.target.value === "") setGuests(1);
                          }}
                          className="text-lg sm:text-xl font-bold font-display w-10 sm:w-12 text-center text-white bg-transparent focus:outline-none [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
                        />
                        <button
                          type="button"
                          aria-label="Increase guests"
                          onClick={() => setGuests(guests + 1)}
                          className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-white text-black hover:bg-accent flex items-center justify-center transition-colors"
                        >
                          <span className="material-symbols-outlined text-[16px] sm:text-[18px]">
                            add
                          </span>
                        </button>
                      </div>
                    </div>
                    {/* Only a package booking is made on this page, so
                        only then is there a booking to save the list to. */}
                    {templateId && (
                      <div className="mt-4 sm:mt-6">
                        <p className="text-sm sm:text-base font-bold text-white">
                          Guest list (optional)
                        </p>
                        <p className="text-xs sm:text-sm text-text-muted mb-3">
                          Add who is coming now, or later from your booking.
                        </p>
                        <GuestList
                          guests={guestList}
                          capacity={guests}
                          canEdit
                          onAdd={async (guest) => {
                            setGuestList((list) => [...list, guest]);
                            return null;
                          }}
                          onRemove={(index) =>
                            setGuestList((list) =>
                              list.filter((_, i) => i !== index),
                            )
                          }
                          notice={
                            guestListTooLong ? (
                              <InlineAlert tone="warning">
                                The list has more people than the {guests}{" "}
                                booked. Remove someone or add more guests.
                              </InlineAlert>
                            ) : null
                          }
                        />
                      </div>
                    )}
                  </div>

                  {asksWho && (
                    <WhoCanCome
                      ref={whoRef}
                      value={visibility}
                      onChange={setVisibility}
                      room={room}
                      listed={guestList.length}
                    />
                  )}

                  {/* Included Services */}
                  <div className="glass-card rounded-2xl sm:rounded-[2rem] p-3 sm:p-8 border border-white/10">
                    <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-6">
                      <span className="material-symbols-outlined text-accent text-lg sm:text-2xl">
                        diamond
                      </span>
                      <h3 className="text-base sm:text-xl font-display font-bold text-white">
                        What&apos;s Included
                      </h3>
                    </div>
                    {withdrawnRequiredItems.length > 0 && (
                      <InlineAlert tone="warning">
                        Required items no longer available:{" "}
                        {withdrawnRequiredItems
                          .map((item) => item.name)
                          .join(", ")}
                        . This package can&apos;t be booked until they are
                        restored or replaced.
                      </InlineAlert>
                    )}
                    {withdrawnOptionalItems.length > 0 && (
                      <InlineAlert tone="warning">
                        Optional items removed:{" "}
                        {withdrawnOptionalItems
                          .map((item) => item.name)
                          .join(", ")}
                        . The updated package price is shown below.
                      </InlineAlert>
                    )}
                    {isLoadingTemplate ? (
                      <div className="grid sm:grid-cols-2 gap-4">
                        {[1, 2, 3, 4].map((i) => (
                          <div
                            key={i}
                            className="p-5 rounded-2xl bg-surface-highlight/30 border border-white/5 h-28 animate-pulse"
                          />
                        ))}
                      </div>
                    ) : includedServices.length > 0 ? (
                      <div className="grid sm:grid-cols-2 gap-4">
                        {includedServices.map((ts: any, i: number) => {
                          const svc = ts.service;
                          const icons = [
                            "check_circle",
                            "celebration",
                            "restaurant",
                            "camera",
                          ];
                          const gradients = ["from-white/10 to-white/10"];
                          return (
                            <div
                              key={ts.id ?? i}
                              className="p-5 rounded-2xl bg-surface-highlight/30 border border-accent/30 bg-accent/5 h-full"
                            >
                              <div className="flex justify-between items-start mb-3">
                                <div
                                  className={`h-10 w-10 rounded-lg bg-linear-to-br ${gradients[i % gradients.length]} flex items-center justify-center text-white shadow-lg`}
                                >
                                  <span className="material-symbols-outlined">
                                    {icons[i % icons.length]}
                                  </span>
                                </div>
                                <span className="material-symbols-outlined text-accent text-[20px]">
                                  check_circle
                                </span>
                              </div>
                              <h4 className="font-bold text-white mb-1">
                                {svc?.name ?? "Service"}
                              </h4>
                              <p className="text-xs text-text-muted mb-3 line-clamp-2">
                                {svc?.description ?? ""}
                              </p>
                              <span className="text-accent font-bold text-sm">
                                Included
                              </span>
                            </div>
                          );
                        })}
                      </div>
                    ) : (
                      <p className="text-text-muted text-sm">
                        All services included in the package price.
                      </p>
                    )}
                  </div>

                  {/* Optional Add-ons */}
                  {allOptionalItems.length > 0 && (
                    <div className="glass-card rounded-2xl sm:rounded-[2rem] p-3 sm:p-8 border border-yellow-400/20">
                      <div className="flex items-center gap-2 sm:gap-3 mb-2">
                        <span className="material-symbols-outlined text-yellow-400 text-lg sm:text-2xl">
                          tune
                        </span>
                        <h3 className="text-base sm:text-xl font-display font-bold text-white">
                          Optional Add-ons
                        </h3>
                      </div>
                      <p className="text-xs text-white/40 mb-6">
                        Uncheck any item you don&apos;t need.
                        {!isEventPrice &&
                          " The price will update automatically."}
                      </p>
                      <div className="space-y-3">
                        {allOptionalItems.map((item) => {
                          const excluded = excludedItemIds.has(item.id);
                          return (
                            <label
                              key={item.id}
                              className={`flex items-center justify-between p-4 rounded-2xl border cursor-pointer transition-all ${
                                excluded
                                  ? "border-white/5 bg-white/2 opacity-50"
                                  : "border-yellow-400/20 bg-yellow-400/5"
                              }`}
                            >
                              <div className="flex items-center gap-3">
                                <input
                                  type="checkbox"
                                  checked={!excluded}
                                  onChange={() => {
                                    setExcludedItemIds((prev) => {
                                      const next = new Set(prev);
                                      if (next.has(item.id))
                                        next.delete(item.id);
                                      else next.add(item.id);
                                      return next;
                                    });
                                  }}
                                  className="accent-yellow-400 h-4 w-4"
                                />
                                <div>
                                  <p className="text-sm font-bold text-white">
                                    {item.label}
                                  </p>
                                  <p className="text-[10px] text-white/40 capitalize">
                                    {item._type}
                                  </p>
                                </div>
                              </div>
                              <span
                                className={`text-sm font-bold ${excluded ? "text-white/30 line-through" : "text-yellow-400"}`}
                              >
                                {!isEventPrice &&
                                  optionalPrice.has(item.id) && (
                                    <Money
                                      amount={optionalPrice.get(item.id)!}
                                    />
                                  )}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                      {isEventPrice && (
                        <p className="mt-4 text-xs text-text-muted">
                          This package has one price for the whole event.
                          Leaving an item out doesn&apos;t change it.
                        </p>
                      )}
                      {saved > 0 && (
                        <div className="mt-4 flex items-center gap-2 text-xs text-green-400 bg-green-400/5 border border-green-400/20 rounded-xl px-4 py-2.5">
                          <span className="material-symbols-outlined text-[16px]">
                            savings
                          </span>
                          You&apos;re saving <Money amount={saved} /> by
                          removing optional items.
                        </div>
                      )}
                    </div>
                  )}

                  {/* Special Requests */}
                  <div className="glass-card rounded-2xl sm:rounded-[2rem] p-3 sm:p-8 border border-white/10">
                    <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-6">
                      <span className="material-symbols-outlined text-accent text-lg sm:text-2xl">
                        edit_note
                      </span>
                      <h3 className="text-base sm:text-xl font-display font-bold text-white">
                        Special Requests
                      </h3>
                    </div>
                    <textarea
                      aria-label="Special requests"
                      className="w-full bg-black/20 border border-white/10 rounded-2xl p-3 sm:p-4 text-sm sm:text-base text-white placeholder-text-muted/50 focus:border-accent focus:ring-1 focus:ring-accent transition-all resize-none h-24 sm:h-32 outline-none"
                      placeholder="Celebrating a birthday? Allergies? Let the organizer know..."
                    ></textarea>
                  </div>
                </>
              )}
            </div>
            {/* Sidebar Summary */}
            <div className="lg:col-span-4 relative">
              <div className="sticky top-32 space-y-6">
                <div className="glass-card rounded-[2rem] overflow-hidden border border-white/10 shadow-glow">
                  <div className="relative h-48">
                    {isLoadingTemplate ? (
                      <div className="w-full h-full bg-surface-highlight/30 animate-pulse" />
                    ) : templateImage ? (
                      <img
                        alt="Event"
                        className="w-full h-full object-cover"
                        src={templateImage}
                      />
                    ) : (
                      <div className="w-full h-full bg-surface-highlight/50 flex items-center justify-center">
                        <span className="material-symbols-outlined text-white/20 text-[64px]">
                          celebration
                        </span>
                      </div>
                    )}
                    <div className="absolute inset-0 bg-linear-to-t from-surface via-surface/50 to-transparent"></div>
                    <div className="absolute bottom-4 left-6 right-6">
                      <div className="flex items-center gap-2 mb-1">
                        <span className="bg-accent text-black text-[10px] font-bold px-2 py-0.5 rounded uppercase tracking-wider">
                          {templateCategory}
                        </span>
                      </div>
                      <h3 className="text-xl font-display font-bold text-white leading-tight">
                        {isLoadingTemplate ? (
                          <span className="opacity-50">Loading…</span>
                        ) : (
                          templateName
                        )}
                      </h3>
                    </div>
                  </div>
                  <div className="p-6 space-y-4">
                    <div className="flex items-start gap-3 pb-4 border-b border-white/5">
                      <div className="h-8 w-8 rounded-full bg-white/5 flex items-center justify-center text-text-muted">
                        <span className="material-symbols-outlined text-[16px]">
                          calendar_today
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">
                          {!startDate
                            ? "No date selected"
                            : !endDate
                              ? new Date(
                                  startDate + "T00:00:00",
                                ).toLocaleDateString(undefined, {
                                  month: "short",
                                  day: "numeric",
                                  year: "numeric",
                                })
                              : `${new Date(startDate + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })} — ${new Date(endDate + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}`}
                        </p>
                        <p className="text-xs text-text-muted">
                          Scheduled date
                        </p>
                      </div>
                    </div>

                    <div className="flex items-start gap-3">
                      <div className="h-8 w-8 rounded-full bg-white/5 flex items-center justify-center text-text-muted">
                        <span className="material-symbols-outlined text-[16px]">
                          location_on
                        </span>
                      </div>
                      <div>
                        <p className="text-sm font-bold text-white">
                          {templateLocation}
                        </p>
                      </div>
                    </div>

                    {asksWho && (
                      <VisibilitySummaryRow
                        value={visibility}
                        section={whoRef}
                      />
                    )}
                  </div>
                  <div className="bg-surface-highlight/30 p-6 space-y-3">
                    {!startDate && oneDayTotal > 0 && (
                      <div className="flex justify-between gap-4 text-sm">
                        <span className="text-text-muted">
                          {isEventPrice
                            ? "Price for the whole event"
                            : "Price for one day"}
                        </span>
                        <span className="text-white">
                          <Money amount={oneDayTotal} />
                        </span>
                      </div>
                    )}
                    <PriceSummary
                      price={price}
                      priceLabel="Package price"
                      feesIncluded={isEventPrice}
                      waitingFor="Pick your dates to see the total."
                    />
                  </div>
                  <div className="p-4">
                    {isFull ? (
                      <div className="space-y-4">
                        <div className="rounded-2xl bg-yellow-400/10 border border-yellow-400/20 p-4 text-center">
                          <p className="text-sm font-bold text-yellow-400">
                            This event is at capacity
                          </p>
                          <p className="text-xs text-white/50 mt-1">
                            Join the waitlist for a chance to get in if a spot
                            opens up.
                          </p>
                        </div>
                        <WaitlistButton
                          key={template.id}
                          templateId={template.id}
                        />
                        {eventFoxer &&
                          renderAskEventFoxer?.({
                            foxer: eventFoxer,
                            templateId: template.id,
                            templateName: template.name || "Event",
                          })}
                      </div>
                    ) : (
                      <>
                        <button
                          disabled={
                            isCreatingBooking ||
                            isLoadingTemplate ||
                            withdrawnRequiredItems.length > 0 ||
                            !(oneDayTotal > 0) ||
                            (!!startDate && !quote) ||
                            guestListTooLong ||
                            !visibilityFits
                          }
                          onClick={async () => {
                            setConfig({
                              templateId: templateId ?? undefined,
                              venueName: templateName,
                              venueImage: templateImage ?? undefined,
                              venueLocation: templateLocation,
                              checkInDate: startDate,
                              checkInTime: null,
                              nights: endDate
                                ? Math.max(
                                    1,
                                    Math.ceil(
                                      (new Date(endDate).getTime() -
                                        new Date(startDate).getTime()) /
                                        (1000 * 60 * 60 * 24),
                                    ),
                                  ) + 1
                                : 1,
                              totalAmount: quote?.totalAmount ?? oneDayTotal,
                              guestCount: guests,
                            });

                            if (!startDate) {
                              setDateError("Please select a check-in date.");
                              return;
                            }

                            if (!isAuthenticated) {
                              toastRequireLogin(
                                "Please log in to complete your booking.",
                              );
                              openLogin();
                              return;
                            }

                            if (templateId) {
                              // Only a price the person has seen is booked.
                              if (!quote) return;
                              setIsCreatingBooking(true);
                              const payload = {
                                templateId,
                                guestCount: guests,
                                startAt: quote.startAt,
                                endAt: quote.endAt,
                                quotedTotal: quote.totalAmount,
                                excludedAssetIds: optionalAssets
                                  .filter((ta) => excludedItemIds.has(ta.id))
                                  .map((ta) => ta.id),
                                excludedServiceIds: optionalServices
                                  .filter((ts) => excludedItemIds.has(ts.id))
                                  .map((ts) => ts.id),
                              };
                              // A request that couldn't be sent keeps its
                              // booking: pressing again with the same choices
                              // only sends the request again.
                              const key = JSON.stringify([payload, guestList]);
                              let bookingId: string;
                              if (bookedFor.current?.key === key) {
                                bookingId = bookedFor.current.bookingId;
                              } else {
                                try {
                                  const result =
                                    await bookFromTemplate(payload);
                                  bookingId = result.booking.id;
                                  bookedFor.current = { key, bookingId };
                                  setDraftIds(result.eventId, bookingId);
                                  // Not awaited: the booking stands whether
                                  // or not this works, and a failure is kept
                                  // with a Retry on the booking page.
                                  void useUnsavedGuestsStore
                                    .getState()
                                    .save(bookingId, guestList);
                                } catch (err) {
                                  setIsCreatingBooking(false);
                                  if (price.handlePriceChanged(err)) return;
                                  toast.error(
                                    getApiErrorMessage(
                                      err,
                                      "Could not create booking. Please try again.",
                                    ),
                                  );
                                  return;
                                }
                              }
                              if (!sendsRequest) {
                                router.push("/checkout");
                                return;
                              }
                              // A public event is paid only once the venue
                              // owner agrees (api#578): the request is sent,
                              // and the booking page says it's waiting.
                              try {
                                await saveBookingVisibility(
                                  bookingId,
                                  toPayload(visibility),
                                );
                                router.push(`/booking/${bookingId}`);
                              } catch (err) {
                                toast.error(
                                  getApiErrorMessage(
                                    err,
                                    "We couldn't send your request. Try again.",
                                  ),
                                );
                                setIsCreatingBooking(false);
                              }
                            } else {
                              router.push("/checkout");
                            }
                          }}
                          className="w-full btn-neon group relative overflow-hidden rounded-xl bg-accent py-4 text-black font-bold text-lg transition-transform active:scale-95 disabled:opacity-60 disabled:cursor-not-allowed"
                        >
                          <span className="relative z-10 flex items-center justify-center gap-2">
                            {isCreatingBooking ? (
                              <>
                                <span className="h-5 w-5 rounded-full border-2 border-black/20 border-t-black animate-spin" />{" "}
                                Creating booking…
                              </>
                            ) : (
                              <>
                                {sendsRequest
                                  ? "Send request"
                                  : "Proceed to Payment"}{" "}
                                <span className="material-symbols-outlined group-hover:translate-x-1 transition-transform">
                                  arrow_forward
                                </span>
                              </>
                            )}
                          </span>
                        </button>
                        {!isLoadingTemplate && !(oneDayTotal > 0) ? (
                          <p className="text-center text-xs text-text-muted mt-3">
                            Pricing for this event isn&apos;t set yet, so it
                            can&apos;t be booked online.
                          </p>
                        ) : (
                          <p className="text-center text-[10px] text-text-muted mt-3">
                            <span className="material-symbols-outlined text-[12px] align-middle mr-1">
                              lock
                            </span>
                            Secure encrypted checkout
                          </p>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="rounded-3xl border border-accent/20 bg-white/3 overflow-hidden">
                  <div className="px-6 pt-6 pb-4 flex items-center gap-3 border-b border-accent/10">
                    <span className="material-symbols-outlined text-accent text-2xl">
                      verified_user
                    </span>
                    <h4 className="text-white font-bold text-sm uppercase tracking-widest">
                      What Happens Next
                    </h4>
                  </div>
                  <div className="p-6 space-y-0">
                    {[
                      {
                        icon: "event_available",
                        title: "Package Confirmed",
                        desc: "The Event Foxer reviews and locks in your event details.",
                      },
                      {
                        icon: "lock",
                        title: "You Pay FoxPassport",
                        desc: "Providers are paid after the booking is completed, not at checkout.",
                      },
                      {
                        icon: "where_to_vote",
                        title: "Check In",
                        desc: "On event day, show your QR code to the Event Foxer at the entrance.",
                      },
                    ].map((step, i) => (
                      <div key={i} className="flex gap-4">
                        <div className="flex flex-col items-center">
                          <div
                            className={`h-9 w-9 rounded-xl flex items-center justify-center shrink-0 ${i === 0 ? "bg-accent text-black" : "bg-white/5 border border-white/10 text-white/40"}`}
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
                            className={`text-sm font-bold mb-0.5 ${i === 0 ? "text-accent" : "text-white/70"}`}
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
      <footer className="bg-black pt-20 pb-10 border-t border-white/10">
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
            <div className="flex gap-6">
              <a
                className="text-xs text-gray-500 hover:text-white font-medium transition-colors"
                href="/privacy"
              >
                Privacy
              </a>
              <a
                className="text-xs text-gray-500 hover:text-white font-medium transition-colors"
                href="/terms"
              >
                Terms
              </a>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}
