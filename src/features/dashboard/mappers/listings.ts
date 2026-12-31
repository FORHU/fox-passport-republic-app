import type { BackendAsset, BackendService } from "@/shared/lib/api-types";
import type {
  InventoryItem,
  ServiceItem,
} from "@/features/dashboard/data/dashboardData";
import { rateUnit } from "@/shared/lib/rateUnit";

function normalizeStatus(status: unknown): string {
  const raw = String(status ?? "").toLowerCase();
  if (!raw) return "available";
  return raw;
}

function toAmount(value: unknown): number {
  const num =
    typeof value === "string"
      ? parseFloat(value)
      : typeof value === "number"
        ? value
        : NaN;
  return Number.isFinite(num) ? num : 0;
}

export function mapBackendAssetToInventoryItem(
  asset: BackendAsset,
): InventoryItem {
  const category =
    typeof asset.category === "string" ? asset.category : "Uncategorized";

  const statusRaw = normalizeStatus(asset.status);
  const status =
    statusRaw === "published"
      ? "Available"
      : statusRaw
        ? statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1)
        : "Available";

  const img = asset.images?.[0]?.url || asset.images?.[0]?.imageUrl || null;

  return {
    id: asset.id,
    name: asset.name,
    category,
    status,
    img,
    rejectionReason: asset.rejectionReason ?? null,
  };
}

export function mapBackendServiceToServiceItem(
  service: BackendService,
): ServiceItem {
  const statusRaw = normalizeStatus(service.status);
  const status =
    statusRaw === "published"
      ? "Active"
      : statusRaw
        ? statusRaw.charAt(0).toUpperCase() + statusRaw.slice(1)
        : "Active";

  // Try to infer a category slug/name for icon+color mapping
  const slug =
    typeof service.category === "string"
      ? service.category.toLowerCase()
      : "other";

  const iconMap: Record<string, string> = {
    planning: "event_note",
    decoration: "brush",
    catering: "restaurant",
    photography: "camera_alt",
    videography: "videocam",
    entertainment: "music_note",
    dj: "music_note",
    live_band: "graphic_eq",
    mc: "mic",
    coordination: "groups",
    other: "room_service",
  };

  const colorMap: Record<string, string> = {
    planning: "text-accent bg-accent/20",
    decoration: "text-pink-400 bg-pink-500/20",
    catering: "text-orange-400 bg-orange-500/20",
    photography: "text-amber-400 bg-amber-500/20",
    videography: "text-amber-400 bg-amber-500/20",
    entertainment: "text-amber-400 bg-amber-500/20",
    dj: "text-amber-400 bg-amber-500/20",
    live_band: "text-amber-400 bg-amber-500/20",
    mc: "text-amber-400 bg-amber-500/20",
    coordination: "text-accent bg-accent/20",
    other: "text-accent bg-accent/20",
  };

  const price = toAmount(service.price);
  const priceUnit = service.billingRate
    ? `/ ${rateUnit(service.billingRate)}`
    : undefined;
  const img =
    service.images?.[0]?.url || service.images?.[0]?.imageUrl || undefined;

  return {
    id: service.id,
    name: service.name,
    price,
    priceUnit,
    status,
    icon: iconMap[slug] || "room_service",
    color: colorMap[slug] || "text-accent bg-accent/20",
    img,
    category: slug,
    tags: Array.isArray((service as any).tags) ? (service as any).tags : [],
    city: (service as any).city ?? undefined,
    isWillingToTravel: (service as any).isWillingToTravel ?? false,
    rejectionReason: service.rejectionReason ?? null,
  };
}
