"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {} from "next/navigation";
import MobileEventDetail from "@/features/event/components/MobileEventDetail";
import { CustomExperienceBuilderModal } from "./CustomExperienceBuilderModal";
import { EventGallery } from "./EventGallery";
import { EventHostCard } from "./EventHostCard";
import { EventInclusions, InclusionItem } from "./EventInclusions";
import { EventVenueOverview } from "./EventVenueOverview";
import { EventBookingSidebar } from "./EventBookingSidebar";
import { EventShareModal } from "./EventShareModal";
import { EventPaymentPanel } from "@/features/event/components/EventPaymentPanel";
import { EventLineItemsPanel } from "@/features/event/components/EventLineItemsPanel";
import ProposePartnershipModal from "@/features/partnership/components/ProposePartnershipModal";
import { heldVenue } from "@/features/event/utils/packageContents";
import { packageProposalTarget } from "@/features/partnership/utils/packageProposalTarget";
import { useQuery } from "@tanstack/react-query";
import { fetchEventLineItems } from "@/features/event/api/marketplaceItems";
import { useApproximateMapCenter } from "../_hooks/useApproximateMapCenter";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { useFavorites } from "@/shared/hooks/useFavorites";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import {
  useRouter as useNavigationRouter,
  useSearchParams,
} from "next/navigation";
import { LOGO_SRC } from "@/shared/lib/assets";
import { signInThen } from "@/shared/auth/returnTo";
import { hasPermission } from "@/shared/lib/permissions";
import { BackButton } from "@/shared/components/ui/BackButton";
import { smartBack } from "@/shared/lib/navigation";

const CATEGORY_ICONS: Record<string, string> = {
  music: "music_note",
  sports: "sports_soccer",
  food: "restaurant",
  art: "palette",
  tech: "computer",
  business: "work",
  wellness: "spa",
  education: "school",
  other: "celebration",
};

export interface EventDetailViewProps {
  eventId: string;
  template: any;
  isPreview?: boolean;
  isDraft?: boolean;
  price: number;
  platformFee: number | null;
  inclusions: InclusionItem[];
  cancellationPolicy: {
    name: string;
    description: string;
  } | null;
  eventDate: string | null;
  location: string | null;
  mapLat: number | null;
  mapLng: number | null;
}

export function EventDetailView({
  eventId,
  template,
  isPreview = false,
  isDraft = false,
  price,
  platformFee,
  inclusions,
  cancellationPolicy,
  eventDate,
  location,
  mapLat,
  mapLng,
}: EventDetailViewProps) {
  const router = useNavigationRouter();
  const { user } = useAuthStore();
  // "Save" used to do nothing. A builder preview or draft has nothing to save.
  const { isFavorited, toggleFavorite } = useFavorites();
  const canSave = !isPreview && !isDraft && !!eventId;
  const saved = canSave && isFavorited(eventId, "event");
  const [isCustomBookingOpen, setIsCustomBookingOpen] = useState(false);
  const [isShareOpen, setIsShareOpen] = useState(false);
  const [isPartnershipOpen, setIsPartnershipOpen] = useState(false);
  const [hasBlockingItems, setHasBlockingItems] = useState(false);
  // Same query (and cache entry) the line-items panel uses, so asking here
  // costs no extra request. Nothing is shown until it says this is an event.
  const { data: lineItems } = useQuery({
    queryKey: ["eventLineItems", eventId],
    queryFn: () => fetchEventLineItems(eventId),
    // Guests can't own an event, so there's nothing to ask for.
    enabled: !!eventId && !!user,
  });
  const isRealEvent = lineItems?.isEvent === true;
  // No venue pin and no template lat/lng: show the city's area instead.
  const hasExactMap = mapLat != null && mapLng != null;
  const approxCenter = useApproximateMapCenter({
    city: template?.targetCity,
    state: template?.targetState,
    country: template?.targetCountry,
    enabled: !hasExactMap,
  });
  // This page only serves public packages (page.tsx 404s otherwise).
  const proposalTarget = packageProposalTarget(template);

  const templateImages: string[] = (template?.images ?? [])
    .map((img: any) => img.url)
    .filter(Boolean);

  const maxAttendees: number | null = template?.maxAttendees ?? null;
  // A package sits at a venue or at its owner's Place, never both.
  const atPrivatePlace = !!template?.place && !heldVenue(template);
  const category: string = template?.category ?? "";

  // Designing a custom experience needs an account. Signed out, sign in first;
  // `?custom=1` brings the user back here with the builder open.
  const openCustomBuilder = () => {
    if (user) setIsCustomBookingOpen(true);
    else signInThen(`/event/${eventId}?custom=1`);
  };

  const searchParams = useSearchParams();
  useEffect(() => {
    if (searchParams.get("custom") !== "1" || !user) return;
    setIsCustomBookingOpen(true);
    router.replace(`/event/${eventId}`, { scroll: false });
  }, [searchParams, user, eventId, router]);

  // Only someone who may propose a partnership sees the button (app#468): the
  // API grants `partnership:propose` to investors alone and refuses anyone
  // else, so other Citizens and signed-out visitors aren't offered it.
  const canPropose = hasPermission(user, "partnership:propose");
  const handleProposePartnership = () => setIsPartnershipOpen(true);

  // Both layouts are in the page and CSS hides one. Only the visible one loads
  // a map, so a visit costs a single map load.
  const isDesktop = useMediaQuery("(min-width: 1024px)");
  const mapPin = hasExactMap ? { lat: mapLat, lng: mapLng } : approxCenter;
  const venueOverview = (visible: boolean) => (
    <EventVenueOverview
      description={template.description}
      location={location}
      mapLat={visible ? mapPin?.lat : null}
      mapLng={visible ? mapPin?.lng : null}
      mapApproximate={!hasExactMap && !!approxCenter}
      atPrivatePlace={atPrivatePlace}
      maxAttendees={maxAttendees}
      category={category}
      cancellationPolicy={cancellationPolicy}
      cancellationPolicyId={template?.cancellationPolicyId}
      isPreview={isPreview}
    />
  );

  return (
    <div className="bg-background bg-gradient-dark text-text-main antialiased min-h-screen flex flex-col selection:bg-accent selection:text-black font-body">
      {/* Mobile-only redesigned view */}
      <div className="lg:hidden">
        <MobileEventDetail
          event={template}
          location={location}
          isPreview={isPreview}
          onShareClick={() => setIsShareOpen(true)}
        >
          {/* The same blocks as the desktop page, so both say the same. */}
          <EventHostCard
            owner={template.owner}
            variant="compact"
            eventId={eventId}
            eventName={template.name}
          />
          <EventInclusions inclusions={inclusions} isPreview={isPreview} />
          {venueOverview(isDesktop === false)}
        </MobileEventDetail>
      </div>

      {/* Desktop / Tablet View */}
      <div className="hidden lg:contents">
        <CustomExperienceBuilderModal
          isOpen={isCustomBookingOpen}
          onClose={() => setIsCustomBookingOpen(false)}
          venuePrice={price}
          template={template}
        />
        {isPartnershipOpen && proposalTarget && (
          <ProposePartnershipModal
            targetVenueId={proposalTarget.venueId}
            targetName={proposalTarget.name}
            targetNote={`This package is held at ${proposalTarget.name}. Your proposal goes to the venue's owner.`}
            onClose={() => setIsPartnershipOpen(false)}
          />
        )}

        {/* Draft Preview Top Banner */}
        {isPreview && isDraft && (
          <div className="fixed top-0 left-0 right-0 z-200 h-9 bg-yellow-500/95 backdrop-blur-sm text-black text-xs font-bold text-center px-4 flex items-center justify-center gap-2">
            <span className="material-symbols-outlined text-[14px]">
              visibility
            </span>
            Draft Preview — this is how your listing will look when published
            <button
              onClick={() =>
                smartBack(router, `/creator-dashboard/events/${eventId}/edit`)
              }
              className="ml-4 underline opacity-70 hover:opacity-100 cursor-pointer"
            >
              ← Back to builder
            </button>
          </div>
        )}

        {/* Top Header */}
        <header
          className={`fixed left-0 right-0 z-50 bg-background/80 backdrop-blur-md border-b border-white/5 h-14 sm:h-20 ${
            isPreview && isDraft ? "top-9" : "top-0"
          }`}
        >
          <div className="mx-auto max-w-7xl px-4 h-full flex items-center justify-between">
            <BackButton
              variant="label"
              hideLabelOnMobile
              onClick={() =>
                smartBack(
                  router,
                  isPreview ? `/creator-dashboard/events/${eventId}/edit` : "/",
                )
              }
            />
            <Link href="/" className="flex items-center gap-2 sm:gap-3 group">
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
            <div className="flex items-center gap-4">
              {!isPreview && proposalTarget && canPropose && (
                <button
                  onClick={handleProposePartnership}
                  className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 hover:bg-accent/10 hover:border-accent/30 text-sm font-medium text-white hover:text-accent transition-colors cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[18px]">
                    handshake
                  </span>{" "}
                  Propose Partnership
                </button>
              )}
              <button
                onClick={() => setIsShareOpen(true)}
                className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 hover:bg-white/5 text-sm font-medium text-white cursor-pointer"
              >
                <span className="material-symbols-outlined text-[18px]">
                  share
                </span>{" "}
                Share
              </button>
              <button
                type="button"
                onClick={() => toggleFavorite(eventId, { type: "event" })}
                disabled={!canSave}
                aria-pressed={saved}
                className="hidden sm:flex items-center gap-2 px-4 py-2 rounded-full border border-white/10 hover:bg-white/5 text-sm font-medium text-white cursor-pointer disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span
                  className={`material-symbols-outlined text-[18px] ${saved ? "text-accent" : ""}`}
                  style={
                    saved ? { fontVariationSettings: "'FILL' 1" } : undefined
                  }
                >
                  {saved ? "favorite" : "favorite_border"}
                </span>{" "}
                {saved ? "In your wishlist" : "Add to wishlist"}
              </button>
            </div>
          </div>
        </header>

        {/* Main Content Area */}
        <main
          className={`grow pb-28 sm:pb-20 px-4 sm:px-6 ${
            isPreview && isDraft ? "pt-26.25 sm:pt-33" : "pt-20 sm:pt-28"
          }`}
        >
          <div className="max-w-7xl mx-auto">
            {/* Title & Metadata */}
            <div className="mb-6">
              <div className="flex flex-wrap items-center gap-2 mb-3">
                {category && (
                  <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-[10px] font-bold uppercase tracking-wider">
                    <span className="material-symbols-outlined text-[12px]">
                      {CATEGORY_ICONS[category] ?? "celebration"}
                    </span>
                    {category}
                  </span>
                )}
                {isPreview && isDraft && (
                  <span className="px-2.5 py-1 rounded-full bg-yellow-500/10 border border-yellow-500/20 text-yellow-400 text-[10px] font-bold uppercase tracking-wider">
                    Draft
                  </span>
                )}
              </div>
              <h1 className="text-3xl md:text-4xl font-display font-bold text-white mb-3">
                {template.name || "Untitled Event"}
              </h1>
              <div className="flex flex-wrap items-center gap-4 text-sm text-white/60">
                {location && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px] text-white/30">
                      location_on
                    </span>
                    {location}
                  </span>
                )}
                {eventDate && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px] text-white/30">
                      calendar_today
                    </span>
                    {eventDate}
                  </span>
                )}
                {maxAttendees && (
                  <span className="flex items-center gap-1">
                    <span className="material-symbols-outlined text-[15px] text-white/30">
                      group
                    </span>
                    Up to {maxAttendees} guests
                  </span>
                )}
              </div>
            </div>

            {/* Gallery Grid & Lightbox */}
            <EventGallery
              eventName={template.name || "Event Gallery"}
              images={templateImages}
              isPreview={isPreview}
            />

            {/* 2-Column Responsive Layout */}
            <div className="grid lg:grid-cols-[1.8fr_1fr] gap-16">
              {/* Left Column */}
              <div className="space-y-10">
                {/* Host summary card */}
                <EventHostCard
                  owner={template.owner}
                  variant="compact"
                  eventId={eventId}
                  eventName={template.name}
                />

                {/* Event detail pills */}
                {(eventDate || maxAttendees || location) && (
                  <div className="space-y-5">
                    {eventDate && (
                      <div className="flex gap-4 items-start">
                        <span className="material-symbols-outlined text-white text-2xl mt-0.5">
                          calendar_today
                        </span>
                        <div>
                          <h3 className="font-bold text-white text-base">
                            Event Date
                          </h3>
                          <p className="text-sm text-text-muted">{eventDate}</p>
                        </div>
                      </div>
                    )}
                    {maxAttendees && (
                      <div className="flex gap-4 items-start">
                        <span className="material-symbols-outlined text-white text-2xl mt-0.5">
                          group
                        </span>
                        <div>
                          <h3 className="font-bold text-white text-base">
                            Guest Capacity
                          </h3>
                          <p className="text-sm text-text-muted">
                            Up to {maxAttendees} guests
                          </p>
                        </div>
                      </div>
                    )}
                    {location && (
                      <div className="flex gap-4 items-start">
                        <span className="material-symbols-outlined text-white text-2xl mt-0.5">
                          location_on
                        </span>
                        <div>
                          <h3 className="font-bold text-white text-base">
                            Location
                          </h3>
                          <p className="text-sm text-text-muted">{location}</p>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {(eventDate || maxAttendees || location) && (
                  <div className="h-px bg-white/10 w-full" />
                )}

                {/* Inclusions & Custom Experience Trigger */}
                <EventInclusions
                  inclusions={inclusions}
                  isPreview={isPreview}
                  onCustomizeClick={openCustomBuilder}
                />

                {(inclusions.length > 0 || isPreview) && (
                  <div className="h-px bg-white/10 w-full" />
                )}

                {/* Venue Description, Interactive Map & Policies */}
                {venueOverview(isDesktop === true)}

                {/* Booked items and payment belong to a real event. On a public
                    template there is none, and the panels would only say "No
                    items booked yet" and "Event not found". */}
                {isRealEvent && (
                  <>
                    <div className="h-px bg-white/10 w-full" />

                    {/* Booked items — ad-hoc marketplace add/remove, status */}
                    <EventLineItemsPanel
                      eventId={eventId}
                      onBlockingChange={setHasBlockingItems}
                    />

                    <div className="h-px bg-white/10 w-full" />

                    {/* Central Payment Panel */}
                    <EventPaymentPanel
                      eventId={eventId}
                      disabledReason={
                        hasBlockingItems
                          ? "Resolve items awaiting provider confirmation above before paying."
                          : null
                      }
                    />
                  </>
                )}

                <div className="h-px bg-white/10 w-full" />

                {/* Full Host Bio & Messaging */}
                <EventHostCard
                  owner={template.owner}
                  variant="full"
                  eventId={eventId}
                  eventName={template.name}
                />
              </div>

              {/* Right Column: Sticky Booking Widget & Mobile Action Bar */}
              <EventBookingSidebar
                eventId={eventId}
                bookingWindow={{
                  priorityOpenAt: template?.priorityOpenAt ?? null,
                  publicOpenAt: template?.publicOpenAt ?? null,
                }}
                price={price}
                platformFee={platformFee}
                billing={template?.billing}
                isPreview={isPreview}
                onCustomExperienceClick={openCustomBuilder}
                bookingSummary={{
                  title: template.name || "Untitled Event",
                  image: templateImages[0],
                  place: location ?? undefined,
                  date: eventDate ?? undefined,
                  price: price > 0 ? price : undefined,
                }}
              />
            </div>
          </div>
        </main>

        {/* Global Footer */}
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
              <p className="text-xs text-gray-500">
                © {new Date().getFullYear()} FoxPassport Republic. All rights
                reserved.
              </p>
              <div className="flex gap-6">
                <a
                  className="text-xs text-gray-500 hover:text-white transition-colors"
                  href="/privacy"
                >
                  Privacy
                </a>
                <a
                  className="text-xs text-gray-500 hover:text-white transition-colors"
                  href="/terms"
                >
                  Terms
                </a>
                <a
                  className="text-xs text-gray-500 hover:text-white transition-colors"
                  href="/cookies"
                >
                  Cookies
                </a>
              </div>
            </div>
          </div>
        </footer>
      </div>

      <EventShareModal
        isOpen={isShareOpen}
        onClose={() => setIsShareOpen(false)}
        eventId={eventId}
        eventName={template?.name || "Event Listing"}
        feedPostId={template?.feedPostId ?? null}
      />
    </div>
  );
}
