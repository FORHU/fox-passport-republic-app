"use client";

import React, {
  useMemo,
  useRef,
  useState,
  useCallback,
  useEffect,
  useLayoutEffect,
} from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { Star, Users, X, Loader2, LocateFixed } from "lucide-react";
import { motion, AnimatePresence } from "motion/react";
import { toast } from "sonner";
import {
  VenuesMap,
  MapVenue,
  CATEGORY_COLORS,
  CATEGORY_LABELS,
  categoryBadgeStyle,
  ViewportChangeReason,
} from "@/shared/components/ui/VenuesMap";
import { LocationSearchResult } from "@/shared/components/ui/LocationSearchControl";
import {
  fetchVenuesByViewport,
  fetchVenuesNear,
  ViewportBounds,
} from "@/features/venue/api/venues";
import { Money } from "@/shared/components/ui/Money";
import { venueRateUnit } from "@/features/venue/helpers/rateUnit";
import { assetUrl } from "@/shared/lib/assets";
import { BackButton } from "@/shared/components/ui/BackButton";
import { ProductTour } from "@/shared/components/ui/ProductTour";
import { MAP_TOUR, MAP_TOUR_KEY } from "./mapTour";

// A searched country has an exact bbox from Mapbox; a searched city
// sometimes doesn't (small towns), so pad a fixed radius around its center
// instead of falling back to the live pixel viewport.
const CITY_FALLBACK_RADIUS_KM = 25;

const PAGE_SIZE = 12;

function boundsFromLocation(location: LocationSearchResult): ViewportBounds {
  if (location.bbox) {
    return {
      west: location.bbox[0],
      south: location.bbox[1],
      east: location.bbox[2],
      north: location.bbox[3],
    };
  }
  const [lng, lat] = location.center;
  const latPad = CITY_FALLBACK_RADIUS_KM / 110.574;
  const lngPad =
    CITY_FALLBACK_RADIUS_KM / (111.32 * Math.cos((lat * Math.PI) / 180));
  return {
    west: lng - lngPad,
    south: lat - latPad,
    east: lng + lngPad,
    north: lat + latPad,
  };
}

interface VenuesMapPageClientProps {
  venues: any[];
}

interface ListVenue extends MapVenue {
  image: string;
  location: string;
  price: number;
  billingRate?: string;
  rating: number;
  reviews: number;
  capacity: number;
  description: string;
  category: string;
}

const FALLBACK_VENUE_IMG = assetUrl("herobackground.jpg");

function resolveVenueImage(v: any): string {
  if (typeof v === "string" && v.trim().length > 0) {
    return v.trim();
  }
  if (!v || typeof v !== "object") {
    return FALLBACK_VENUE_IMG;
  }
  if (typeof v.imageUrl === "string" && v.imageUrl.trim().length > 0) {
    return v.imageUrl.trim();
  }
  if (typeof v.image === "string" && v.image.trim().length > 0) {
    return v.image.trim();
  }
  if (typeof v.img === "string" && v.img.trim().length > 0) {
    return v.img.trim();
  }
  if (Array.isArray(v.images) && v.images.length > 0) {
    const first = v.images[0];
    if (typeof first === "string" && first.trim().length > 0) {
      return first.trim();
    }
    if (first && typeof first === "object") {
      const u = first.url || first.imageUrl || first.secure_url;
      if (typeof u === "string" && u.trim().length > 0) {
        return u.trim();
      }
    }
  }
  return FALLBACK_VENUE_IMG;
}

function VenueListCard({
  venue,
  selected,
  onSelect,
}: {
  venue: ListVenue;
  selected: boolean;
  onSelect: () => void;
}) {
  const imageSrc = resolveVenueImage(venue);

  return (
    <div
      onClick={onSelect}
      className={`group cursor-pointer rounded-2xl border shadow-sm transition-all overflow-hidden bg-listing hover:bg-listing-hover ${
        selected
          ? "border-(--accent-text) ring-1 ring-(--accent-text)"
          : "border-listing-edge hover:border-listing-edge-hover"
      }`}
    >
      <div className="flex gap-3 p-3">
        <div className="relative h-24 w-28 shrink-0 rounded-xl overflow-hidden bg-white/10">
          <Image
            src={imageSrc || FALLBACK_VENUE_IMG}
            alt={venue.name || "Venue"}
            fill
            sizes="112px"
            className="object-cover group-hover:scale-105 transition-transform duration-300"
          />
        </div>
        <div className="flex-1 min-w-0 flex flex-col">
          <div className="flex items-start justify-between gap-1">
            <h3 className="text-sm font-bold text-white truncate">
              {/* The keyboard way to select the card (the card itself is a
                  mouse target); stopPropagation so the card's own click
                  doesn't toggle it straight back. */}
              <button
                type="button"
                aria-pressed={selected}
                onClick={(e) => {
                  e.stopPropagation();
                  onSelect();
                }}
                className="max-w-full truncate text-left cursor-pointer rounded focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-(--accent-text)"
              >
                {venue.name}
              </button>
            </h3>
            {venue.category && (
              <span
                className="text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-full shrink-0"
                style={categoryBadgeStyle(venue.category)}
              >
                {CATEGORY_LABELS[venue.category] ?? venue.category}
              </span>
            )}
          </div>
          {venue.location && (
            <p className="text-xs text-white/60 truncate mt-0.5">
              {venue.location}
            </p>
          )}
          <div className="flex items-center gap-3 mt-1.5 text-[11px] text-white/70">
            {venue.rating > 0 && (
              <span className="flex items-center gap-1">
                <Star className="w-3 h-3 fill-accent text-accent" />
                {venue.rating.toFixed(1)}
                {venue.reviews > 0 && (
                  <span className="text-white/50">({venue.reviews})</span>
                )}
              </span>
            )}
            {venue.capacity > 0 && (
              <span className="flex items-center gap-1">
                <Users className="w-3 h-3" />
                {venue.capacity}
              </span>
            )}
          </div>
          <div className="flex items-center justify-between mt-auto pt-2">
            <p className="text-sm font-bold text-white">
              <Money amount={venue.price} />
              <span className="text-[10px] font-normal text-white/60">
                /{venueRateUnit(venue.billingRate)}
              </span>
            </p>
            <Link
              href={`/venues/${venue.id}`}
              onClick={(e) => e.stopPropagation()}
              className="text-[10px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full bg-accent text-black hover:bg-accent-hover transition-colors"
            >
              Book Now
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}

// Floating detail card over the map — appears when a pin is selected on the screen.
function VenueDetailCard({
  venue,
  onClose,
  buildingCompanions = [],
  onSelectCompanion,
}: {
  venue: ListVenue;
  onClose: () => void;
  buildingCompanions?: ListVenue[];
  onSelectCompanion?: (id: string) => void;
}) {
  const detailImage = resolveVenueImage(venue);

  return (
    <motion.div
      initial={{ y: 20, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 20, opacity: 0 }}
      transition={{ duration: 0.25, ease: [0, 0, 0.2, 1] }}
      className="absolute bottom-16 sm:bottom-6 left-6 z-20 w-[calc(100%-3rem)] sm:max-w-sm max-h-[calc(100%-5.5rem)] sm:max-h-[calc(100%-3rem)] rounded-[2rem] border border-accent/30 bg-surface/95 backdrop-blur-xl overflow-y-auto"
    >
      <div className="relative h-40 w-full bg-white/10">
        <Image
          src={detailImage || FALLBACK_VENUE_IMG}
          alt={venue.name || "Venue"}
          fill
          sizes="384px"
          className="object-cover"
        />
        <button
          onClick={onClose}
          aria-label="Close"
          className="absolute top-3 right-3 h-8 w-8 rounded-full bg-black/60 hover:bg-black/90 text-white flex items-center justify-center transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
        {venue.category && (
          <span
            className="absolute top-3 left-3 text-[10px] font-bold uppercase tracking-wider px-2.5 py-1 rounded-full shadow"
            style={categoryBadgeStyle(venue.category, { onPhoto: true })}
          >
            {CATEGORY_LABELS[venue.category] ?? venue.category}
          </span>
        )}
      </div>

      <div className="p-4 space-y-3">
        <div>
          <h3 className="text-base font-bold text-white leading-tight">
            {venue.name}
          </h3>
          {venue.location && (
            <p className="text-xs text-white/60 mt-0.5">{venue.location}</p>
          )}
        </div>

        <div className="flex items-center gap-4 text-xs text-white/70">
          {venue.rating > 0 && (
            <span className="flex items-center gap-1">
              <Star className="w-3.5 h-3.5 fill-accent text-accent" />
              {venue.rating.toFixed(1)}
              {venue.reviews > 0 && (
                <span className="text-white/50">
                  ({venue.reviews} review{venue.reviews === 1 ? "" : "s"})
                </span>
              )}
            </span>
          )}
          {venue.capacity > 0 && (
            <span className="flex items-center gap-1">
              <Users className="w-3.5 h-3.5" />
              Up to {venue.capacity} guests
            </span>
          )}
        </div>

        {venue.description && (
          <p className="text-xs text-white/70 leading-relaxed line-clamp-2">
            {venue.description}
          </p>
        )}

        {/* Same Building / Complex Companions */}
        {buildingCompanions && buildingCompanions.length > 0 && (
          <div className="pt-2.5 border-t border-white/10 space-y-1.5">
            <div className="flex items-center gap-1.5 text-[11px] font-bold text-amber-400">
              <span>🏢</span>
              <span>
                Also in this building ({buildingCompanions.length + 1}{" "}
                spaces/events):
              </span>
            </div>
            <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden">
              {buildingCompanions.map((comp) => (
                <button
                  type="button"
                  key={comp.id}
                  onClick={() => onSelectCompanion?.(comp.id)}
                  className="shrink-0 flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-left text-xs transition-colors cursor-pointer group"
                >
                  <span className="font-bold text-white truncate max-w-[130px] group-hover:text-accent transition-colors">
                    {comp.name}
                  </span>
                  <span className="text-[10px] text-lime-400 font-bold">
                    <Money amount={comp.price} />
                  </span>
                </button>
              ))}
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-white/15">
          <p className="text-base font-bold text-white">
            <Money amount={venue.price} />
            <span className="text-xs font-normal text-white/60">
              /{venueRateUnit(venue.billingRate)}
            </span>
          </p>
          <Link
            href={`/venues/${venue.id}`}
            className="text-xs font-bold uppercase tracking-wider px-4 py-2 rounded-full bg-accent text-black hover:bg-accent-hover transition-colors"
          >
            Book Now
          </Link>
        </div>
      </div>
    </motion.div>
  );
}

export function VenuesMapPageClient({
  venues: initialVenues,
}: VenuesMapPageClientProps) {
  const router = useRouter();
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "map">("list");
  const cardRefs = useRef<Record<string, HTMLDivElement | null>>({});

  // Viewport-bounded state: only load what is on the screen!
  const [mapRawVenues, setMapRawVenues] = useState<any[]>(initialVenues ?? []);
  const [rawVenues, setRawVenues] = useState<any[]>(initialVenues ?? []);
  const [totalCount, setTotalCount] = useState<number>(
    initialVenues?.length ?? 0,
  );
  const [page, setPage] = useState<number>(1);
  const [currentBounds, setCurrentBounds] = useState<ViewportBounds | null>(
    null,
  );
  const [searchQuery, setSearchQuery] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  // A country/city picked from the map's location search. While set, it
  // pins what "on screen" means for search purposes — panning/zooming
  // around within it no longer narrows results back down to whatever
  // sliver of it the camera happens to be showing.
  const [selectedLocation, setSelectedLocation] =
    useState<LocationSearchResult | null>(null);
  const selectedLocationRef = useRef(selectedLocation);
  useEffect(() => {
    selectedLocationRef.current = selectedLocation;
  }, [selectedLocation]);

  // "Near me" is a point-in-polygon check against GET /venues/near, not a
  // viewport/radius query — it answers "does any venue's drawn service area
  // actually cover where I am," which can be true for a venue nowhere near
  // the current screen and false for one visible on it. Mutually exclusive
  // with `selectedLocation`: both pin what "on screen" means for search
  // purposes, and only one filter should win.
  const [nearMeActive, setNearMeActive] = useState(false);
  const nearMeActiveRef = useRef(false);
  useEffect(() => {
    nearMeActiveRef.current = nearMeActive;
  }, [nearMeActive]);
  const [isLocatingNear, setIsLocatingNear] = useState(false);
  const [nearMeCenter, setNearMeCenter] = useState<[number, number] | null>(
    null,
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedSearch(searchQuery);
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const [isLoadingViewport, setIsLoadingViewport] = useState<boolean>(false);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  // The last viewport load failed: the list is stale or empty for that
  // reason, not because the area has no venues.
  const [loadFailed, setLoadFailed] = useState<boolean>(false);

  // Debounce viewport queries (350ms) to prevent API spam while actively dragging
  const debounceTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  // Bumped on every viewport/search fetch so a slower, now-stale response
  // (e.g. an earlier viewport before a quick pan) can't clobber a newer one.
  const viewportFetchSeqRef = useRef(0);

  // Separate sequence for map-pin fetches, which can also run on their own
  // (after a resize) without touching the list.
  const mapPinsFetchSeqRef = useRef(0);

  // The query the list's current page 1 was fetched with — the pinned
  // location's bounds or the viewport's, plus the search text. Prev/Next
  // page through this, not whatever the camera shows by the time they click.
  const listQueryRef = useRef<{
    bounds: ViewportBounds;
    search: string;
  } | null>(null);

  // "Near me" returns every match at once, so its pages are sliced from here
  // instead of fetched.
  const nearMeVenuesRef = useRef<any[]>([]);

  const listParentRef = useRef<HTMLDivElement>(null);
  // On mobile the list is display:none while the map shows, which drops its
  // scroll position; it's saved here when switching away and restored after.
  const listScrollTopRef = useRef(0);

  // For when the list's contents are replaced, so a restored mobile scroll
  // position doesn't land somewhere arbitrary in the new list.
  const scrollListToTop = useCallback(() => {
    listScrollTopRef.current = 0;
    listParentRef.current?.scrollTo({ top: 0, behavior: "smooth" });
  }, []);

  useLayoutEffect(() => {
    if (mobileView === "list" && listParentRef.current) {
      listParentRef.current.scrollTop = listScrollTopRef.current;
    }
  }, [mobileView]);

  const showMobileView = (view: "list" | "map") => {
    if (view === mobileView) return;
    if (view === "map" && listParentRef.current) {
      listScrollTopRef.current = listParentRef.current.scrollTop;
    }
    setMobileView(view);
  };

  const normalizeListVenue = useCallback((v: any): ListVenue => {
    const resolvedImg = resolveVenueImage(v);
    return {
      id: v.id,
      name: v.title ?? v.name ?? "Untitled venue",
      lat: v.lat,
      lng: v.lng,
      boundary: v.boundary,
      subtitle: v.loc ?? v.location ?? undefined,
      imageUrl: resolvedImg !== FALLBACK_VENUE_IMG ? resolvedImg : null,
      image: resolvedImg,
      location: v.loc ?? v.location ?? "",
      price: Number(v.price) || 0,
      billingRate: v.billingRate ?? undefined,
      rating: Number(v.rating) || 0,
      reviews: Number(v.reviews) || 0,
      capacity: Number(v.guestCount ?? v.capacity) || 0,
      description: v.description ?? "",
      category:
        typeof v.category === "object"
          ? (v.category?.name ?? v.category?.slug ?? "")
          : (v.category ?? ""),
    };
  }, []);

  const mapVenues: ListVenue[] = useMemo(
    () =>
      (mapRawVenues ?? [])
        .filter((v) => v.lat != null && v.lng != null)
        .map(normalizeListVenue),
    [mapRawVenues, normalizeListVenue],
  );

  const listVenues: ListVenue[] = useMemo(
    () =>
      (rawVenues ?? [])
        .filter((v) => v.lat != null && v.lng != null)
        .map(normalizeListVenue),
    [rawVenues, normalizeListVenue],
  );

  const selectedVenue = useMemo(
    () => mapVenues.find((v) => v.id === selectedId) ?? null,
    [mapVenues, selectedId],
  );

  // All venues/events sharing the exact same building/coordinate with selected venue
  const buildingCompanions = useMemo(() => {
    if (
      !selectedVenue ||
      selectedVenue.lat == null ||
      selectedVenue.lng == null
    ) {
      return [];
    }
    const selLat = selectedVenue.lat;
    const selLng = selectedVenue.lng;
    return mapVenues.filter(
      (v) =>
        v.id !== selectedVenue.id &&
        v.lat != null &&
        v.lng != null &&
        Math.abs(v.lat - selLat) < 0.00015 &&
        Math.abs(v.lng - selLng) < 0.00015,
    );
  }, [selectedVenue, mapVenues]);

  // Pins for the map (max 1000, lightweight). Its own sequence guard, so it
  // can run alone after a resize as well as alongside a list fetch.
  const refreshMapPins = useCallback(
    (bounds: ViewportBounds, search: string) => {
      const seq = ++mapPinsFetchSeqRef.current;
      fetchVenuesByViewport({
        ...bounds,
        page: 1,
        limit: 1000,
        lightweight: true,
        search: search || undefined,
      })
        .then((resp) => {
          if (seq === mapPinsFetchSeqRef.current) {
            setMapRawVenues(resp.venues);
          }
        })
        .catch(() => {});
    },
    [],
  );

  // When camera moves, query the screen bounding box
  const handleViewportChange = useCallback(
    (bounds: ViewportBounds) => {
      setCurrentBounds(bounds);
      if (debounceTimerRef.current) {
        clearTimeout(debounceTimerRef.current);
      }

      debounceTimerRef.current = setTimeout(async () => {
        setIsLoadingViewport(true);
        const seq = ++viewportFetchSeqRef.current;
        const search = debouncedSearch;
        try {
          refreshMapPins(bounds, search);

          // Page 1 of the list
          const resp = await fetchVenuesByViewport({
            ...bounds,
            page: 1,
            limit: PAGE_SIZE,
            search: search || undefined,
          });
          if (seq !== viewportFetchSeqRef.current) return;
          listQueryRef.current = { bounds, search };
          setLoadFailed(false);
          setRawVenues(resp.venues);
          setTotalCount(resp.total);
          setPage(1);
          scrollListToTop();
        } catch (err) {
          console.warn("Could not query viewport venues:", err);
          if (seq === viewportFetchSeqRef.current) setLoadFailed(true);
        } finally {
          if (seq === viewportFetchSeqRef.current) {
            setIsLoadingViewport(false);
          }
        }
      }, 350);
    },
    [debouncedSearch, refreshMapPins, scrollListToTop],
  );

  // Camera movement. Ignored while a location is pinned via search —
  // otherwise the very first pan inside, say, Baguio would immediately
  // narrow the query back down to a tiny pixel rectangle and undo the point
  // of picking a place. Only a real pan/zoom refetches the list: flying to
  // or back from a selected venue, and resizes (window resize, the map
  // showing after the mobile toggle), would otherwise replace the list and
  // throw away the user's scroll position.
  const handleMapViewportChange = useCallback(
    (bounds: ViewportBounds, meta?: { reason: ViewportChangeReason }) => {
      if (selectedLocationRef.current || nearMeActiveRef.current) return;
      const reason = meta?.reason ?? "user";
      if (reason === "selection") return;
      if (reason === "resize") {
        // Keep the pins covering whatever the resized map now shows; the
        // list stays as it is.
        setCurrentBounds(bounds);
        refreshMapPins(bounds, debouncedSearch);
        return;
      }
      handleViewportChange(bounds);
    },
    [handleViewportChange, refreshMapPins, debouncedSearch],
  );

  // Only sets state — the effect below (watching `selectedLocation`) is
  // what actually fetches, so picking a place triggers exactly one fetch
  // instead of racing this against that effect.
  const handleLocationSelect = useCallback((result: LocationSearchResult) => {
    setNearMeActive(false);
    setSelectedLocation(result);
  }, []);

  const handleLocationClear = useCallback(() => {
    setSelectedLocation(null);
  }, []);

  const handleNearMe = useCallback(() => {
    if (typeof navigator === "undefined" || !navigator.geolocation) {
      toast.error("Location isn't available in this browser.");
      return;
    }
    setIsLocatingNear(true);
    navigator.geolocation.getCurrentPosition(
      async (position) => {
        const { latitude: lat, longitude: lng } = position.coords;
        try {
          const venues = await fetchVenuesNear(lat, lng);
          if (venues.length === 0) {
            toast.error(
              "No venue's service area covers your current location yet. Search for a nearby city instead.",
            );
            return;
          }
          // A viewport fetch still pending or in flight must not land on top
          // of the near-me results.
          if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
          viewportFetchSeqRef.current++;
          mapPinsFetchSeqRef.current++;
          setIsLoadingViewport(false);
          nearMeVenuesRef.current = venues;
          setSelectedLocation(null);
          setNearMeActive(true);
          setNearMeCenter([lng, lat]);
          setRawVenues(venues.slice(0, PAGE_SIZE));
          setMapRawVenues(venues);
          setTotalCount(venues.length);
          setPage(1);
          scrollListToTop();
        } catch {
          toast.error(
            "Couldn't check your location right now. Try again, or search for a city.",
          );
        } finally {
          setIsLocatingNear(false);
        }
      },
      (err) => {
        toast.error(
          err.code === err.PERMISSION_DENIED
            ? "Location is blocked. Allow it in your browser's site settings, or search for a city instead."
            : "Couldn't get your location. Try again, or search for a city.",
        );
        setIsLocatingNear(false);
      },
      { enableHighAccuracy: true, timeout: 10000 },
    );
  }, [scrollListToTop]);

  const handleNearMeClear = useCallback(() => {
    nearMeVenuesRef.current = [];
    setNearMeActive(false);
    setNearMeCenter(null);
    if (currentBounds) handleViewportChange(currentBounds);
  }, [currentBounds, handleViewportChange]);

  // Refetch when search text or the pinned location changes — scoped to
  // the pinned location's bounds when one is set, otherwise whatever the
  // map is currently showing.
  useEffect(() => {
    if (nearMeActive) return;
    const bounds = selectedLocation
      ? boundsFromLocation(selectedLocation)
      : currentBounds;
    if (bounds) {
      handleViewportChange(bounds);
    }
    // Deliberately excludes `currentBounds`/`handleViewportChange`: those
    // already trigger their own fetch on real map movement or location
    // selection, and including them here would double-fetch on every pan.
  }, [debouncedSearch, selectedLocation]);

  const totalPages = Math.ceil(totalCount / PAGE_SIZE);
  const hasNextPage = page < totalPages;
  const hasPrevPage = page > 1;

  // Pages change only from the Prev/Next buttons — never from scrolling.
  const handlePageChange = useCallback(
    async (newPage: number) => {
      if (
        isLoadingMore ||
        isLoadingViewport ||
        newPage < 1 ||
        newPage > totalPages
      )
        return;

      if (nearMeActive) {
        const start = (newPage - 1) * PAGE_SIZE;
        setRawVenues(nearMeVenuesRef.current.slice(start, start + PAGE_SIZE));
        setPage(newPage);
        scrollListToTop();
        return;
      }

      const query = listQueryRef.current;
      if (!query) return;
      // A pan/search started while this page loads wins over it.
      const seq = viewportFetchSeqRef.current;
      setIsLoadingMore(true);

      try {
        const resp = await fetchVenuesByViewport({
          ...query.bounds,
          page: newPage,
          limit: PAGE_SIZE,
          search: query.search || undefined,
        });
        if (seq !== viewportFetchSeqRef.current) return;
        // Replace entirely for pagination instead of appending
        setRawVenues(resp.venues);
        setTotalCount(resp.total);
        setPage(newPage);
        scrollListToTop();
      } catch (err) {
        console.warn("Error loading page:", err);
        toast.error("Couldn't load that page of venues. Try again.");
      } finally {
        setIsLoadingMore(false);
      }
    },
    [isLoadingMore, isLoadingViewport, totalPages, nearMeActive, scrollListToTop],
  );

  // Selection handlers: bidirectional sync between map pin & sidebar card
  const handleSelect = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
  };

  const handleMapVenueClick = (id: string) => {
    setSelectedId((prev) => (prev === id ? null : id));
    // Scroll card into view
    cardRefs.current[id]?.scrollIntoView({
      behavior: "smooth",
      block: "nearest",
    });
  };

  return (
    <div className="h-screen w-full bg-canvas text-white font-body flex flex-col overflow-hidden">
      {/* pb-24 below lg keeps the list and map clear of the fixed MobileBottomNav */}
      <div className="flex-1 w-full flex min-h-0 pt-16 sm:pt-28 pb-24 lg:pb-0">
        {/* Left: scrollable venue list */}
        <div
          className={`${mobileView === "map" ? "hidden" : "flex"} sm:flex w-full sm:w-[400px] lg:w-[440px] shrink-0 flex-col border-r border-white/10 min-h-0`}
        >
          <div className="px-4 sm:px-6 py-4 shrink-0">
            <h1 className="text-xl font-display font-bold flex items-center gap-2">
              <BackButton onClick={() => router.back()} />
              <span className="material-symbols-outlined text-accent">
                map
              </span>
              Venues Map
            </h1>

            {/* Search Bar */}
            <div data-tour="map-search" className="mt-4 mb-2 flex gap-2">
              <div className="relative flex-1">
                <span className="material-symbols-outlined absolute left-3 top-1/2 -translate-y-1/2 text-white/40 text-[18px]">
                  search
                </span>
                <input
                  type="text"
                  aria-label="Search venues or location"
                  placeholder="Search venues or location..."
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    if (nearMeActive) setNearMeActive(false);
                  }}
                  className="w-full bg-white/5 border border-white/10 rounded-xl py-2 pl-9 pr-4 text-sm text-white placeholder:text-white/30 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent/50 transition-all"
                />
              </div>
              <button
                type="button"
                onClick={nearMeActive ? handleNearMeClear : handleNearMe}
                disabled={isLocatingNear}
                aria-label="Venues near me"
                aria-pressed={nearMeActive}
                title={
                  nearMeActive
                    ? "Clear and browse the map again"
                    : "Show venues whose service area covers your current location"
                }
                className={`shrink-0 flex items-center justify-center h-9 w-9 rounded-xl border transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-wait ${
                  nearMeActive
                    ? "bg-accent/15 border-accent/40 text-accent"
                    : "bg-white/5 border-white/10 text-white/60 hover:text-white hover:border-white/30"
                }`}
              >
                {isLocatingNear ? (
                  <Loader2 className="w-4 h-4 animate-spin" />
                ) : (
                  <LocateFixed className="w-4 h-4" />
                )}
              </button>
            </div>

            {/* Screen-Scoped Counter */}
            <div className="flex items-center justify-between mt-1 text-xs">
              <p className="text-white/60" aria-live="polite">
                {isLoadingViewport ? (
                  <span className="flex items-center gap-1.5 text-accent font-mono">
                    <Loader2 className="w-3 h-3 animate-spin" /> Scanning
                    viewport...
                  </span>
                ) : (
                  <span>
                    Showing{" "}
                    <strong className="text-white">{listVenues.length}</strong>{" "}
                    of <strong className="text-white">{totalCount}</strong>{" "}
                    {nearMeActive ? "venues near you" : "venues on screen"}
                  </span>
                )}
              </p>
              {nearMeActive ? (
                <button
                  type="button"
                  onClick={handleNearMeClear}
                  title="Clear and follow the map again"
                  className="flex items-center gap-1 text-[10px] font-mono text-accent bg-accent/10 px-2 py-0.5 rounded-full border border-accent/20 hover:bg-accent/20 transition-colors cursor-pointer"
                >
                  Near you
                  <X className="w-2.5 h-2.5" />
                </button>
              ) : selectedLocation ? (
                <button
                  type="button"
                  onClick={handleLocationClear}
                  title="Clear location filter and follow the map again"
                  className="flex items-center gap-1 text-[10px] font-mono text-amber-400 bg-amber-400/10 px-2 py-0.5 rounded-full border border-amber-400/20 hover:bg-amber-400/20 transition-colors cursor-pointer"
                >
                  Filtered · {selectedLocation.name}
                  <X className="w-2.5 h-2.5" />
                </button>
              ) : (
                currentBounds && (
                  <span className="text-[10px] font-mono text-accent bg-accent/10 px-2 py-0.5 rounded-full border border-accent/40">
                    Live Viewport
                  </span>
                )
              )}
            </div>

            {/* Category Badges */}
            <div
              data-tour="map-legend"
              className="flex flex-wrap gap-x-3 gap-y-1.5 mt-3"
            >
              {Object.entries(CATEGORY_LABELS).map(([key, label]) => (
                <span
                  key={key}
                  className="flex items-center gap-1.5 text-[10px] text-white/70"
                >
                  <span
                    className="h-2.5 w-2.5 rounded-full shrink-0"
                    style={{ background: CATEGORY_COLORS[key] }}
                  />
                  {label}
                </span>
              ))}
            </div>
          </div>

          {/* List Container (pages change only via Prev/Next) */}
          <div
            ref={listParentRef}
            data-tour="map-list"
            className="flex-1 overflow-y-auto px-4 sm:px-6 pb-6 space-y-3"
          >
            {isLoadingViewport && listVenues.length === 0 ? (
              <div className="space-y-3 py-4">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-28 rounded-2xl border border-listing-edge bg-listing animate-pulse"
                  />
                ))}
              </div>
            ) : loadFailed && listVenues.length === 0 ? (
              <div
                role="alert"
                className="rounded-2xl border border-listing-edge bg-listing py-16 flex flex-col items-center justify-center gap-2 text-center px-4"
              >
                <span aria-hidden className="material-symbols-outlined text-[36px] text-white/20">
                  cloud_off
                </span>
                <p className="text-sm font-semibold text-white/70">
                  Couldn&apos;t load venues for this area
                </p>
                <p className="text-xs text-white/50 max-w-xs">
                  Check your connection, then try again.
                </p>
                <button
                  type="button"
                  onClick={() => currentBounds && handleViewportChange(currentBounds)}
                  className="mt-3 rounded-full bg-accent px-5 py-2 text-xs font-extrabold text-black cursor-pointer"
                >
                  Try again
                </button>
              </div>
            ) : listVenues.length === 0 ? (
              <div className="rounded-2xl border border-listing-edge bg-listing py-16 flex flex-col items-center justify-center gap-2 text-white/30 text-center px-4">
                <span aria-hidden className="material-symbols-outlined text-[36px] text-white/20">
                  travel_explore
                </span>
                {debouncedSearch ? (
                  <>
                    <p className="text-sm font-semibold text-white/60">
                      No venues match &ldquo;{debouncedSearch}&rdquo; here
                    </p>
                    <p className="text-xs text-white/40 max-w-xs">
                      Clear the search, or pan and zoom the map to look
                      elsewhere.
                    </p>
                    <button
                      type="button"
                      onClick={() => setSearchQuery("")}
                      className="mt-3 rounded-full border border-white/20 px-5 py-2 text-xs font-bold text-white hover:bg-white/10 cursor-pointer"
                    >
                      Clear search
                    </button>
                  </>
                ) : (
                  <>
                    <p className="text-sm font-semibold text-white/60">
                      No venues in this screen area
                    </p>
                    <p className="text-xs text-white/40 max-w-xs">
                      Pan or zoom the map to discover venues across other
                      regions or cities.
                    </p>
                  </>
                )}
              </div>
            ) : (
              <>
                {loadFailed && (
                  <div
                    role="alert"
                    className="mb-3 flex items-center justify-between gap-3 rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-2 text-xs text-amber-200"
                  >
                    <span>Couldn&apos;t refresh venues for this area.</span>
                    <button
                      type="button"
                      onClick={() => currentBounds && handleViewportChange(currentBounds)}
                      className="font-bold underline underline-offset-2 cursor-pointer"
                    >
                      Try again
                    </button>
                  </div>
                )}
                <div className="relative w-full space-y-3 pb-4">
                  {listVenues.map((venue) => (
                    <div
                      key={venue.id}
                      ref={(el) => {
                        cardRefs.current[venue.id] = el;
                      }}
                    >
                      <VenueListCard
                        venue={venue}
                        selected={venue.id === selectedId}
                        onSelect={() => handleSelect(venue.id)}
                      />
                    </div>
                  ))}
                </div>

                {/* Pagination Controls */}
                {totalPages > 1 && (
                  <div className="flex items-center justify-between gap-3 py-4 border-t border-white/10 mt-4 shrink-0">
                    <button
                      type="button"
                      onClick={() => handlePageChange(page - 1)}
                      disabled={!hasPrevPage || isLoadingMore}
                      className="text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border border-white/10 text-white/60 hover:text-white hover:border-white/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      ← Prev
                    </button>
                    {isLoadingMore ? (
                      <div className="flex items-center gap-2 text-xs text-accent font-mono">
                        <Loader2 className="w-4 h-4 animate-spin" />
                        <span>Loading...</span>
                      </div>
                    ) : (
                      <span className="text-[11px] font-mono text-white/50 uppercase tracking-wider">
                        Page {page} of {totalPages}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => handlePageChange(page + 1)}
                      disabled={!hasNextPage || isLoadingMore}
                      className="text-[11px] font-bold uppercase tracking-wider px-3 py-1.5 rounded-full border border-white/10 text-white/60 hover:text-white hover:border-white/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed cursor-pointer"
                    >
                      Next →
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>

        {/* Right: Map fills viewport */}
        <div
          data-tour="map-canvas"
          className={`${mobileView === "map" ? "block" : "hidden"} sm:block relative flex-1 min-w-0 p-4`}
        >
          <VenuesMap
            venues={mapVenues}
            fitToContent={false}
            zoom={6}
            center={nearMeCenter ?? undefined}
            selectedVenueId={selectedId}
            onVenueClick={handleMapVenueClick}
            onBuildingClick={(clusterVenues) => {
              if (clusterVenues.length > 0) {
                setSelectedId(clusterVenues[0].id);
              }
            }}
            onViewportChange={handleMapViewportChange}
            onLocationSelect={handleLocationSelect}
            onLocationClear={handleLocationClear}
            className="h-full w-full rounded-[2rem] border border-white/10 overflow-hidden shadow-2xl"
          />

          {/* Floating Selected Card over Map */}
          <AnimatePresence>
            {selectedVenue && (
              <VenueDetailCard
                key={selectedVenue.id}
                venue={selectedVenue}
                onClose={() => setSelectedId(null)}
                buildingCompanions={buildingCompanions}
                onSelectCompanion={setSelectedId}
              />
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* Mobile Toggle Button */}
      <div
        data-tour="map-toggle"
        className="sm:hidden fixed bottom-24 left-1/2 -translate-x-1/2 z-40"
      >
        <div className="flex items-center gap-1 rounded-full bg-black/80 backdrop-blur-xl border border-white/10 p-1 shadow-2xl">
          <button
            onClick={() => showMobileView("list")}
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              mobileView === "list"
                ? "bg-accent text-black"
                : "text-white/60"
            }`}
          >
            List ({listVenues.length})
          </button>
          <button
            onClick={() => showMobileView("map")}
            className={`px-4 py-2 rounded-full text-xs font-bold uppercase tracking-wider transition-colors cursor-pointer ${
              mobileView === "map" ? "bg-accent text-black" : "text-white/60"
            }`}
          >
            Map
          </button>
        </div>
      </div>
      <ProductTour tourKey={MAP_TOUR_KEY} steps={MAP_TOUR} />
    </div>
  );
}
