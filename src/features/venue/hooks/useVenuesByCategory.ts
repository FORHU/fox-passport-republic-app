"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/shared/lib/axios";
import type { CoverageArea } from "@/features/venue/types/venue";

interface VenueImage {
  id: string;
  imageUrl: string;
  altText?: string;
  isPrimary: boolean;
}

interface VenuePricing {
  id: string;
  pricePerDay: number;
  pricePerHour?: number;
  currency: string;
}

interface VenueHost {
  id: string;
  name: string;
  username: string;
  profileImage?: string;
}

interface VenueCategory {
  id: string;
  name: string;
  slug: string;
}

export interface Venue {
  id: string;
  name: string;
  title: string;
  description: string;
  venueType: string;
  capacity?: number;
  status: string;
  isPublished: boolean;
  address: string;
  city: string;
  state: string;
  country: string;
  host: VenueHost;
  rating?: number;
  reviews?: number;
  location: string;
  province: string;
  billingRate?: string;
  spaceType?: string[];
  lat?: number | null;
  lng?: number | null;
  boundary?: [number, number][] | null;
  /** How far the venue serves (mobile#498); null when not set. */
  coverageArea?: CoverageArea | null;
  category: VenueCategory | null;
  pricing: VenuePricing[];
  images: VenueImage[];
  _count?: {
    reviews: number;
    events: number;
  };
  facilities?: string[];
  recommendedCapacity?: number;
  seatingArrangements?: string[];
  stageConfig?: string;
  setupOptions?: string[];
  operatingHours?: any;
  blockedDates?: Date[];
  minBookingTime?: number;
  depositRequirements?: string;
  floorPlanUrls?: string[];
  seatingLayoutUrls?: string[];
  parkingInformation?: string;
  accessibilityInformation?: string;
  entranceInstructions?: string;
  packages?: any[];
  recommendedAssets?: any[];
  recommendedServices?: any[];
}

// Added explicit typing for Axios response payload structure
interface AxiosVenuePayload {
  venues?: Venue[];
  data?: Venue[];
}

const fetchVenuesByCategory = async (
  categoryName: string | null,
): Promise<Venue[]> => {
  if (!categoryName) return [];

  // Convert category name to slug (lowercase, replace spaces with hyphens)
  const categorySlug = categoryName
    .toLowerCase()
    .replace(/\s+/g, "-")
    .replace(/&/g, "");

  // Shared client, so this goes through the Next proxy and picks up auth from
  // the httpOnly cookie like every other client call.
  const response = await api.get<AxiosVenuePayload>(
    `/venues/category/${categorySlug}`,
  );

  return response.data.venues || response.data.data || [];
};

export function useVenuesByCategory(categoryName: string | null) {
  const {
    data: venues = [],
    isLoading: loading,
    error,
  } = useQuery<Venue[], Error>({
    queryKey: ["venues-by-category", categoryName],
    queryFn: () => fetchVenuesByCategory(categoryName),
    enabled: !!categoryName,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  return {
    venues,
    loading,
    error:
      error instanceof Error ? error.message : error ? String(error) : null,
  };
}
