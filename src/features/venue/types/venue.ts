export enum VenueStatus {
  DRAFT = "draft",
  PENDING_REVIEW = "pending_review",
  PUBLISHED = "published",
  SUSPENDED = "suspended",
  ARCHIVED = "archived",
}

export enum VenueType {
  INDOOR = "indoor",
  OUTDOOR = "outdoor",
  MIX = "mix",
  HOTEL = "hotel",
  BEACH_RESORT = "beach_resort",
  GARDEN = "garden",
  OTHER = "other",
}

/** How far a venue serves, narrowest first: the API's `VenueCoverage`. */
export const VENUE_COVERAGE_AREAS = [
  "local",
  "municipal",
  "city",
  "province",
  "national",
  "international",
] as const;

export type CoverageArea = (typeof VENUE_COVERAGE_AREAS)[number];

export interface Host {
  id?: string;
  name: string;
  avatar: string;
  bio: string;
  createdAt?: string;
  email?: string;
  phone?: string;
}

export interface Policy {
  id: string;
  name: string;
  description?: string;
  rules?: PolicyRule[];
}

export interface PolicyRule {
  id: string;
  from: number;
  to: number;
  refund: number;
}

export interface VenueItem {
  id: string;
  name: string;
  value: number;
  icon: string;
  desc: string;
  category: "spaces" | "amenities" | "tech" | "staff" | "rules";
}

export interface GalleryItem {
  id: string;
  url: string;
  caption?: string;
  file?: File;
}

export interface VenueImage {
  id?: string;
  url?: string;
  imageUrl?: string;
  image?: string;
  altText?: string;
  caption?: string;
}

export interface Venue {
  id: string;
  title?: string;
  name: string;
  address?: string;
  location?: string;
  province?: string;
  latitude?: number;
  longitude?: number;
  lat?: number | null;
  lng?: number | null;
  boundary?: [number, number][] | null;
  coverageArea?: CoverageArea | null;
  image?: string;
  images?: string[];
  rating?: number;
  reviews?: number;
  reviewCount?: number;
  price?: number | string;
  billingRate?: string;
  capacity?: number;
  cap?: number;
  /** Per-extra-guest surcharge the mayor sets. When present, bookings
   *  exceeding `capacity` are allowed but held as requests pending the
   *  Venue Foxer's approval before payment is collected. */
  extraGuestRate?: number | null;
  type?: string;
  venueType?: string;
  spaceType?: string[];
  spaceTypes?: string[];
  amenities?: string[];
  techAv?: string[];
  staffing?: string[];
  policies?: (Policy | string)[];
  description?: string;
  host?: Host;
  hostId?: string;
  ownerId?: string;
  owner_id?: string;
  creatorId?: string;
  userId?: string;
  user_id?: string;
  venueImages?: VenueImage[];
  status?: string;
  baseRate?: number;
  occupancyRate?: number;
  occupancy?: number;
  category?: string;
  country?: string;
  state?: string;
  district?: string;
  city?: string;
}

export interface VenueUpdatePayload {
  name: string;
  description: string;
  category: string;
  capacity: number;
  address?: string;
  city?: string;
  state?: string;
  district?: string;
  country?: string;
  boundary?: [number, number][];
  /** `null` clears a saved area. */
  coverageArea?: CoverageArea | null;
  price: number;
  extraGuestRate?: number;
  spaceType: string[];
  amenities: string[];
  techAv: string[];
  staffing: string[];
  policies: string[];
  cancellationPolicyId?: string;
  cancellationType?: string;
  flexibleRefundPercent?: number;
  flexibleRefundHours?: number;
  operatingHours?: any;
  /** Every photo, in order; replaces the venue's whole set. */
  imgIds?: string[];
  // Omitted when updating an already-approved venue's details — a generic
  // update should never carry a status the backend would apply (see
  // useHostVenueEdit's submitVenue), only a real draft/resubmit action sets
  // this.
  status?: string;
}

export interface POIResult {
  lat: number;
  lng: number;
  name: string;
  address: string;
  category: string;
  relevance: number;
}
