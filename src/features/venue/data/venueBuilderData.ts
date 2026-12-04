// Venue Builder Data Constants
import { VenueType, type CoverageArea } from "@/features/venue/types/venue";

export interface ResourceCategory {
  id: string;
  label: string;
  icon: string;
}

export interface ResourceItem {
  id: string;
  name: string;
  value: number;
  icon: string;
  desc: string;
  category: string;
  image?: string; // local object URL or remote URL
  file?: File; // the actual File from the device
}

export interface GalleryItem {
  id: string;
  url: string; // local object URL (for preview) or remote URL
  caption: string;
  file?: File;
  image?: string; // the actual File from the device (present before upload)
  fileId?: string; // the stored File's id, for a photo already on the venue
}

export const RESOURCE_CATEGORIES: ResourceCategory[] = [
  { id: "spaces", label: "Space Types", icon: "weekend" },
  { id: "tech", label: "Tech & AV", icon: "speaker" },
  { id: "amenities", label: "Amenities", icon: "wifi" },
  { id: "staff", label: "Staffing", icon: "badge" },
  { id: "rules", label: "Policies", icon: "gavel" },
];

export const INITIAL_RESOURCES: Record<string, ResourceItem[]> = {
  spaces: [],
  tech: [],
  amenities: [],
  staff: [],
  rules: [],
};

export const VENUE_TYPES = Object.values(VenueType)
  .filter((t) => t.toLowerCase() !== "other")
  .map((t) => t.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()));

// Same wording as mobile (mobile#498), so both apps read alike.
export const COVERAGE_AREA_LABELS: Record<CoverageArea, string> = {
  local: "Local",
  municipal: "Municipal",
  city: "City-wide",
  province: "Province-wide",
  national: "National",
  international: "International",
};

export const COVERAGE_AREA_HINTS: Record<CoverageArea, string> = {
  local: "Within the immediate locality or barangay.",
  municipal: "Within the municipality or town.",
  city: "Throughout the city.",
  province: "Across the entire province.",
  national: "Throughout the country.",
  international: "Across more than one country.",
};

// export const SAMPLE_GALLERY_URLS = [
//   "https://images.unsplash.com/photo-1582037928769-181f2422677e?q=80&w=1000",
//   "https://images.unsplash.com/photo-1574391884720-385e66752079?q=80&w=1000",
// ];
