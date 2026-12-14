import { cookies } from "next/headers";
import { SESSION_COOKIES } from "@/shared/auth/session-cookies";
import { cache } from "react";
import { config } from "@/shared/lib/config";
import type { Foxer } from "@/shared/api/foxers";
import type { EventTemplateDetail } from "@/shared/api/event-templates";
import {
  filterLandingVenues,
  loadLandingEvents,
  type LandingEvent,
  type LandingVenue,
} from "@/shared/data/landingJourney";
import { requireAuth } from "./auth";
import { joinPlace } from "../place";
import { venueCategoryParams } from "../venueCategory";
import { assetUrl } from "@/shared/lib/assets";

async function getAuthToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return (
    SESSION_COOKIES.map((name) => cookieStore.get(name)?.value).find(Boolean) ??
    null
  );
}

/**
 * No refresh here: a Better Auth session renews itself while it is used, so a
 * 401 reaching this module means the session is genuinely over.
 */

/**
 * Deliberately does NOT redirect.
 *
 * `redirect()` signals by throwing, and every one of the 27 fetchers in this
 * file wraps `serverFetch` in a try/catch - so a redirect raised here was caught
 * as if it were a fetch failure, logged as "Failed to fetch ...", and swallowed.
 * The page then rendered with empty data and returned 200 instead of sending the
 * user anywhere. It also targeted `/login`, which is not a route in this app.
 *
 * Authentication belongs to the page-level guards (`requireAuth` / `requireHost`
 * / `requireAdmin`), which run before any of this and are not inside a catch.
 */
function authFailed(): null {
  console.warn("[API] 401 and refresh failed — treating as unauthenticated");
  return null;
}

async function serverFetch(
  endpoint: string,
  params?: Record<string, string>,
): Promise<any> {
  const token = await getAuthToken();
  const baseUrl = config.apiUrl;

  let url = `${baseUrl}${endpoint}`;
  if (params) {
    const qs = new URLSearchParams(params).toString();
    if (qs) url += `?${qs}`;
  }

  console.log(`[API] Fetching: ${url}`);

  const doFetch = (t: string | null) =>
    fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(t ? { Authorization: `Bearer ${t}` } : {}),
      },
      cache: "no-store",
    });

  let res: Response;

  try {
    res = await doFetch(token);
  } catch {
    console.warn(`[API] Network error fetching ${url} — API may be offline`);
    return null;
  }

  if (res.status === 401) {
    // No refresh attempt here — see the note at the top of this file. Nothing
    // in a Server Component can persist a rotated token, so trying would spend
    // the session's only refresh token and lose its replacement.
    return authFailed();
  }

  if (!res.ok) {
    const text = await res.text().catch(() => "");
    console.error(`[API] ${res.status} ${res.statusText}: ${text}`);
    throw new Error(`API request failed: ${res.status} ${res.statusText}`);
  }

  return res.json();
}

export async function publicServerFetch<T = Record<string, unknown>>(
  endpoint: string,
  params?: Record<string, string>,
  options: { revalidate?: number | false; tags?: string[] } = { revalidate: 60 },
): Promise<T | null> {
  const baseUrl = config.apiUrl;
  let url = `${baseUrl}${endpoint}`;
  if (params) {
    const qs = new URLSearchParams(params).toString();
    if (qs) url += `?${qs}`;
  }

  try {
    const nextOptions: { revalidate?: number | false; tags?: string[] } = {};
    if (typeof options.revalidate !== "undefined") {
      nextOptions.revalidate = options.revalidate;
    }
    if (options.tags && options.tags.length > 0) {
      nextOptions.tags = options.tags;
    }

    const res = await fetch(url, {
      headers: { "Content-Type": "application/json" },
      next: nextOptions,
    });
    if (!res.ok) {
      return null;
    }
    return res.json() as Promise<T>;
  } catch {
    return null;
  }
}

// Exported for other server utilities that need a raw fetch helper
export async function getServerApi() {
  const token = await getAuthToken();
  const baseUrl = config.apiUrl;

  const request = async (
    endpoint: string,
    options: { params?: Record<string, string> } = {},
  ) => {
    let url = `${baseUrl}${endpoint}`;
    if (options.params) {
      const qs = new URLSearchParams(options.params).toString();
      if (qs) url += `?${qs}`;
    }
    const res = await fetch(url, {
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      cache: "no-store",
    });
    if (!res.ok) {
      // Attach the status so getUser can distinguish an authoritative 401 from
      // a transport failure - they call for opposite behaviour.
      const err = Object.assign(new Error(`${res.status} ${res.statusText}`), {
        status: res.status,
      });
      throw err;
    }
    const body = await res.json();
    return { data: body };
  };

  return {
    get: (endpoint: string, options?: { params?: Record<string, string> }) =>
      request(endpoint, options),
  };
}

function extractList(body: any): any[] {
  const list =
    body?.venues ??
    body?.templates ??
    body?.assets ??
    body?.services ??
    body?.events ??
    body?.users ??
    body?.categories ??
    body?.data ??
    body;
  return Array.isArray(list) ? list : [];
}

function extractOne(body: any): any {
  return (
    body?.venue ??
    body?.template ??
    body?.asset ??
    body?.service ??
    body?.event ??
    body?.category ??
    body?.user ??
    body?.data ??
    body
  );
}

const FALLBACK_IMG = assetUrl("herobackground.jpg");

function normalizeImages(images: any[]): string[] {
  if (!Array.isArray(images) || images.length === 0) return [FALLBACK_IMG];
  const urls = images
    .map((img) =>
      typeof img === "string" ? img : img?.url || img?.imageUrl || "",
    )
    .filter(Boolean);
  return urls.length > 0 ? urls : [FALLBACK_IMG];
}

function normalizeVenue(v: any) {
  const images = normalizeImages(v.images ?? v.gallery ?? []);
  const img = images[0] || FALLBACK_IMG;
  const mayor = v.mayor ?? v.host ?? null;
  return {
    ...v,
    hostId: v.hostId ?? v.mayorId ?? mayor?.id ?? null,
    host: mayor
      ? {
          id: mayor.id,
          name: mayor.name || "Venue Owner",
          avatar:
            mayor.imgId ||
            `https://ui-avatars.com/api/?name=${encodeURIComponent(mayor.name || "Owner")}&background=ccff00&color=000`,
          bio: typeof mayor.bio === "string" ? mayor.bio.trim() : "",
          email: mayor.email,
        }
      : null,
    title: v.title || v.name || "Untitled Venue",
    type: v.type || v.venueType || "Venue",
    loc: v.location || joinPlace(v.city, v.state ?? v.province, v.country),
    cap: v.capacity ? `${v.capacity} guests` : "—",
    location: v.location || joinPlace(v.city, v.state ?? v.province, v.country),
    // The region shown after the location — the API calls it `state`.
    province: v.province || v.state || v.country || "",
    price: Number(v.price || v.pricePerNight || 0),
    rating: Number(v.rating || v.averageRating || 0),
    reviews: Number(v.reviews || v.reviewCount || 0),
    images,
    img,
    description: v.description || "",
    category:
      typeof v.category === "object"
        ? v.category?.name || v.category?.slug || ""
        : v.category || "",
    guestCount: Number(v.guestCount || v.capacity || 0),
    bedroomCount: Number(v.bedroomCount || v.bedrooms || 0),
    bathroomCount: Number(v.bathroomCount || v.bathrooms || 0),
    status: v.status || "draft",
    bookings: v.bookingsCount ?? v.bookings ?? null,
    revenue: v.revenue ? Number(v.revenue) : null,
    facilities: v.facilities || [],
    recommendedCapacity: v.recommendedCapacity || 0,
    seatingArrangements: v.seatingArrangements || [],
    stageConfig: v.stageConfig || "",
    setupOptions: v.setupOptions || [],
    operatingHours: v.operatingHours || null,
    blockedDates: v.blockedDates || [],
    minBookingTime: v.minBookingTime || 0,
    depositRequirements: v.depositRequirements || "",
    floorPlanUrls: v.floorPlanUrls || [],
    seatingLayoutUrls: v.seatingLayoutUrls || [],
    parkingInformation: v.parkingInformation || "",
    accessibilityInformation: v.accessibilityInformation || "",
    entranceInstructions: v.entranceInstructions || "",
    packages: v.packages || [],
    recommendedAssets: v.recommendedAssets || [],
    recommendedServices: v.recommendedServices || [],
  };
}

export async function getDashboardStats() {
  try {
    const body = await serverFetch("/admin/stats");
    return (
      body?.data || {
        totalUsers: 0,
        activeEvents: 0,
        pendingApprovals: 0,
        totalRevenue: 0,
        totalBookings: 0,
        bookingsByDay: [0, 0, 0, 0, 0, 0, 0],
        categoryStats: [],
      }
    );
  } catch (error) {
    console.error("Failed to fetch dashboard stats:", error);
    return {
      totalUsers: 0,
      activeEvents: 0,
      pendingApprovals: 0,
      totalRevenue: 0,
      totalBookings: 0,
      bookingsByDay: [0, 0, 0, 0, 0, 0, 0],
      categoryStats: [],
    };
  }
}

export async function getVenues() {
  try {
    const body = await publicServerFetch("/venues");
    return extractList(body).map(normalizeVenue);
  } catch (error) {
    console.error("Failed to fetch venues:", error);
    return [];
  }
}

/**
 * Every venue, in every status — the list the admin Venues tab and Map show.
 * Left in the API's own shape (`mayor`, `images`), exactly what their client
 * refetch (`useAdminData("venues")`) returns, so the first render and every
 * poll after it agree.
 */
export async function getAdminVenues() {
  try {
    const body = await serverFetch("/admin/venues");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin venues:", error);
    return [];
  }
}

export async function getAdminPendingVenues() {
  try {
    const body = await serverFetch("/admin/venues/pending");
    return extractList(body).map(normalizeVenue);
  } catch (error) {
    console.error("Failed to fetch admin pending venues:", error);
    return [];
  }
}

export async function getAdminPendingAssets() {
  try {
    const body = await serverFetch("/admin/assets/pending");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin pending assets:", error);
    return [];
  }
}

export async function getAdminAllAssets() {
  try {
    const body = await serverFetch("/admin/assets");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin all assets:", error);
    return [];
  }
}

export async function getAdminPendingServices() {
  try {
    const body = await serverFetch("/admin/services/pending");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin pending services:", error);
    return [];
  }
}

export async function getAdminAllServices() {
  try {
    const body = await serverFetch("/admin/services");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin all services:", error);
    return [];
  }
}

export async function getAdminEvents() {
  try {
    const endpoint = "/admin/event-templates/pending";
    const limit = "200";
    const firstPage = await serverFetch(endpoint, { page: "1", limit });
    const totalPages = Math.max(
      1,
      Number(firstPage?.pagination?.totalPages) || 1,
    );
    const remainingPages = await Promise.all(
      Array.from({ length: totalPages - 1 }, (_, index) =>
        serverFetch(endpoint, { page: String(index + 2), limit }),
      ),
    );
    return [firstPage, ...remainingPages].flatMap(extractList);
  } catch (error) {
    console.error("Failed to fetch pending admin event templates:", error);
    return [];
  }
}

export async function getAdminEventTemplates() {
  try {
    const body = await serverFetch("/admin/event-templates");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin event templates:", error);
    return [];
  }
}

export async function getEvents(ownerId?: string) {
  try {
    const params = ownerId ? { ownerId } : undefined;
    const body = await serverFetch("/event-templates", params);
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch events:", error);
    return [];
  }
}

export async function getCategories() {
  try {
    const body = await publicServerFetch("/categories", undefined, {
      revalidate: 300,
      tags: ["categories"],
    });
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch categories:", error);
    return [];
  }
}

/**
 * The admin's view of the category catalog: every category, including listing
 * categories nothing uses yet, and never cached (admin dashboards stay dynamic,
 * and an edit must show on the next load).
 */
export async function getAdminCategories() {
  try {
    const body = await serverFetch("/categories", { includeEmpty: "true" });
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin categories:", error);
    return [];
  }
}

export interface UsersPage {
  users: any[];
  /** `undefined` when the request failed, so callers fall back to a refetch. */
  pagination?: { page: number; limit: number; total: number; totalPages: number };
}

/**
 * The first page of the user directory, with the API's pagination so the
 * admin Citizens header shows the real total from the first render rather
 * than the length of the page.
 */
export async function getUsers(): Promise<UsersPage> {
  try {
    const body = await serverFetch("/users");
    return { users: extractList(body), pagination: body?.pagination };
  } catch (error) {
    console.error("Failed to fetch users:", error);
    return { users: [] };
  }
}

export async function getAllAssets() {
  try {
    const body = await serverFetch("/asset");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch assets:", error);
    return [];
  }
}

export async function getAllServices() {
  try {
    const body = await serverFetch("/service");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch services:", error);
    return [];
  }
}

export async function getAllBookings() {
  try {
    const [serviceBody, assetBody, eventBody] = await Promise.all([
      serverFetch("/service/bookings"),
      serverFetch("/asset/bookings"),
      serverFetch("/bookings"),
    ]);
    return {
      serviceBookings: extractList(serviceBody),
      assetBookings: extractList(assetBody),
      eventBookings: extractList(eventBody),
    };
  } catch (error) {
    console.error("Failed to fetch bookings:", error);
    return { serviceBookings: [], assetBookings: [], eventBookings: [] };
  }
}

export async function getServicesByHostId(hostId: string) {
  try {
    const body = await serverFetch("/service", { ownerId: hostId });
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch services:", error);
    return [];
  }
}

export async function getAssetsByHostId(ownerId: string) {
  try {
    const body = await serverFetch("/asset", { ownerId });
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch assets:", error);
    return [];
  }
}

export async function getVenuesByHostId(hostId: string) {
  try {
    const body = await serverFetch("/venues", { hostId });
    return extractList(body).map(normalizeVenue);
  } catch (error) {
    console.error("Failed to fetch venues:", error);
    return [];
  }
}

// The aggregate for the dashboard landing page, which genuinely renders all four
// resources. Pages that show only one should call the single-resource fetcher
// above instead - calling this for one list costs four requests and discards
// three of them.
//
// Composed from those same fetchers so each resource has one definition of its
// endpoint, params and shaping. Each already returns [] on failure, so a single
// dead resource degrades that section rather than blanking the dashboard, which
// the previous per-call `.catch(() => ({}))` was doing by hand.
export async function getHostDashboard(userId: string) {
  await requireAuth();

  const [events, venues, inventory, services] = await Promise.all([
    getEvents(userId),
    getVenuesByHostId(userId),
    getAssetsByHostId(userId),
    getServicesByHostId(userId),
  ]);

  return { events, venues, inventory, services };
}

export async function getBookingById(id: string) {
  try {
    const body = await serverFetch(`/bookings/${id}`);
    return extractOne(body);
  } catch {
    return null;
  }
}

export const getVenueById = cache(async (id: string) => {
  try {
    const body = await publicServerFetch(`/venues/${id}`, undefined, {
      revalidate: 60,
      tags: ["venues", `venue:${id}`],
    });
    const data = extractOne(body);
    if (!data) return null;
    return normalizeVenue(data);
  } catch {
    return null;
  }
});

export const getFoxerById = cache(async (id: string): Promise<Foxer | null> => {
  try {
    const body = await publicServerFetch<{ data?: Foxer }>(
      `/users/foxers/${id}`,
      undefined,
      { revalidate: 60, tags: ["foxers", `foxer:${id}`] },
    );
    return body?.data ?? null;
  } catch {
    return null;
  }
});

export async function getCategoryBySlug(slug: string) {
  try {
    const body = await publicServerFetch(`/categories/slug/${slug}`, undefined, {
      revalidate: 300,
      tags: ["categories", `category:${slug}`],
    });
    return extractOne(body);
  } catch (error) {
    console.error(`Failed to fetch category ${slug}:`, error);
    return null;
  }
}

export async function getEventsByCategory(categorySlug: string) {
  try {
    const body = await publicServerFetch(
      "/event-templates/browse",
      { category: categorySlug },
      { revalidate: 60, tags: ["event-templates"] },
    );
    return extractList(body);
  } catch (error) {
    console.error(
      `Failed to fetch events for category ${categorySlug}:`,
      error,
    );
    return [];
  }
}

export async function getFeaturedEventTemplates(limit = 4) {
  try {
    const body = await publicServerFetch(
      "/event-templates/browse",
      { limit: String(limit) },
      { revalidate: 60, tags: ["event-templates"] },
    );
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch featured event templates:", error);
    return [];
  }
}

export async function getPublicEventTemplates(limit = 100) {
  try {
    const body = await publicServerFetch(
      "/event-templates/browse",
      { limit: String(limit) },
      { revalidate: 60, tags: ["event-templates"] },
    );
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch public event templates:", error);
    return [];
  }
}

export async function getPublicFoxers(limit = 100) {
  try {
    const body = await publicServerFetch(
      "/users/foxers",
      { limit: String(limit) },
      { revalidate: 60, tags: ["foxers"] },
    );
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch public foxers:", error);
    return [];
  }
}

export async function getLandingFoxerTotal(): Promise<number> {
  try {
    const body = await publicServerFetch<{ pagination?: { total?: number } }>(
      "/users/foxers",
      { limit: "1", page: "1" },
      { revalidate: 300, tags: ["foxers"] },
    );
    return body?.pagination?.total ?? 0;
  } catch {
    return 0;
  }
}

export async function getLandingVenues(limit = 80): Promise<LandingVenue[]> {
  try {
    const body = await publicServerFetch<{ venues?: any[]; data?: any[] }>(
      "/venues",
      { limit: String(limit) },
      { revalidate: 60, tags: ["venues"] },
    );
    const list = body?.venues ?? body?.data ?? [];
    return filterLandingVenues(list);
  } catch {
    return [];
  }
}

export async function getLandingEvents(limit = 40): Promise<LandingEvent[]> {
  try {
    return await loadLandingEvents(limit, async (page, pageLimit) => {
      const body = await publicServerFetch<{ data?: LandingEvent[] }>(
        "/event-templates/browse",
        { page: String(page), limit: String(pageLimit) },
        { revalidate: 60, tags: ["event-templates"] },
      );
      return (body?.data ?? []) as LandingEvent[];
    });
  } catch {
    return [];
  }
}

export const getPublicEventTemplateById = cache(
  async (id: string): Promise<EventTemplateDetail | null> => {
    try {
      const body = await publicServerFetch<{ data?: EventTemplateDetail }>(
        `/event-templates/browse/${id}`,
        undefined,
        { revalidate: 60, tags: ["event-templates", `event-template:${id}`] },
      );
      return body?.data ?? null;
    } catch (error) {
      console.error(`Failed to fetch event template ${id}:`, error);
      return null;
    }
  },
);

export async function getTrendingEventsByCategory(categorySlug: string) {
  try {
    const body = await publicServerFetch(
      "/event-templates/trending",
      { category: categorySlug },
      { revalidate: 60, tags: ["event-templates"] },
    );
    return extractList(body);
  } catch (error) {
    console.error(
      `Failed to fetch trending events for category ${categorySlug}:`,
      error,
    );
    return [];
  }
}

export async function getVenuesByCategory(categorySlug: string) {
  try {
    const body = await publicServerFetch(
      "/venues",
      venueCategoryParams(categorySlug),
      { revalidate: 60, tags: ["venues"] },
    );
    return extractList(body).map(normalizeVenue);
  } catch (error) {
    console.error(
      `Failed to fetch venues for category ${categorySlug}:`,
      error,
    );
    return [];
  }
}

export interface SearchResult {
  id: string;
  name: string;
  description?: string;
  category?: string;
  city?: string;
  targetCity?: string;
  price?: number;
  currency?: string;
  images?: { url: string }[];
}

export async function getAdminDisputes() {
  try {
    const body = await serverFetch("/admin/disputes");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin disputes:", error);
    return [];
  }
}

export async function getAdminRefunds() {
  try {
    const body = await serverFetch("/admin/refunds");
    return extractList(body);
  } catch (error) {
    console.error("Failed to fetch admin refunds:", error);
    return [];
  }
}

export async function getSearchResults(params: {
  type?: string;
  city?: string;
  category?: string;
  startDate?: string;
  endDate?: string;
  q?: string;
}): Promise<SearchResult[]> {
  try {
    const queryParams: Record<string, string> = {};
    if (params.type) queryParams.type = params.type;
    if (params.city) queryParams.city = params.city;
    if (params.category) queryParams.category = params.category;
    if (params.startDate) queryParams.startDate = params.startDate;
    if (params.endDate) queryParams.endDate = params.endDate;
    if (params.q) queryParams.q = params.q;
    const body = await serverFetch("/search", queryParams);
    return body?.data?.results ?? [];
  } catch (error) {
    console.error("Failed to fetch search results:", error);
    return [];
  }
}
