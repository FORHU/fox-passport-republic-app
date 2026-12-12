// Event Builder Data Constants

export interface ResourceItem {
  id: string;
  name: string;
  cost: number;
  icon: string;
  desc: string;
  imageUrl?: string;
  resourceType?: "venue" | "asset" | "service" | "talent";
  agreedPrice?: number;
  isOptional?: boolean;
  /** The listing's category slug (gear and services), e.g. "photography". */
  category?: string;
  /** Who supplies it (gear and services): the listing's owner (app#469). */
  providerId?: string;
  providerName?: string;
  // Venue-only location fields for auto-fill
  city?: string;
  state?: string;
  country?: string;
  lat?: number | null;
  lng?: number | null;
  // Venue-only: the host's tie to this venue. "approved" (owns it or has an
  // approved affiliation) joins a package at once; "pending" (application
  // or invite awaiting a decision) and "none" can still be added, and
  // saving sends the Mayor a request (api#459). Undefined for non-venue
  // items, where it's meaningless.
  affiliationStatus?: "approved" | "pending" | "none";
  mayorId?: string;
}

export interface GalleryItem {
  id: string;
  url: string;
  caption: string;
  file?: File;
  fileId?: string;
}

export interface ResourceCategory {
  id: string;
  label: string;
  icon: string;
}

export const RESOURCE_CATEGORIES: ResourceCategory[] = [
  { id: "venue", label: "Venues", icon: "apartment" },
  { id: "talent", label: "Talent", icon: "groups" },
  { id: "service", label: "Services", icon: "room_service" },
  { id: "equipment", label: "Equipment", icon: "speaker" },
];

export const AVAILABLE_RESOURCES: Record<string, ResourceItem[]> = {
  venue: [],
  talent: [],
  service: [],
  equipment: [],
  vibe: [],
};

export const EVENT_CATEGORIES = [
  "Corporate",
  "Birthday",
  "Wedding",
  "Social",
  "Other",
];

// Icon categories for cost breakdown calculations
export const VENUE_ICONS = ["location_city", "warehouse", "forest"];

/** Whether a package line is the venue (older items carry only its icon). */
export const isVenueItem = (
  item: Pick<ResourceItem, "resourceType" | "icon">,
) => item.resourceType === "venue" || VENUE_ICONS.includes(item.icon);
export const TALENT_ICONS = [
  "music_note",
  "local_bar",
  "movie_filter",
  "mic",
  "camera_alt",
  "videocam",
];
