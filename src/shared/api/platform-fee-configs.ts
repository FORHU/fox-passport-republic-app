import api from "@/shared/lib/axios";

/** Mirrors `KNOWN_TRANSACTION_TYPES`/`KNOWN_CATEGORIES` in the api's
 * `src/modules/platform-fee-config/platform-fee-config.service.ts`. */
export const TRANSACTION_TYPES = [
  "event_item",
  "event_processing",
  "venue",
  "asset",
  "service",
  "sponsorship",
  "event",
] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_TYPE_LABEL: Record<TransactionType, string> = {
  event_item: "Event items",
  event_processing: "Event processing fee",
  venue: "Venues booked directly",
  asset: "Gear booked directly",
  service: "Services booked directly",
  sponsorship: "Sponsorships",
  event: "Older events, whole booking",
};

export const FEE_CATEGORIES = [
  "corporate",
  "birthday",
  "wedding",
  "social",
  "other",
] as const;
/** What an Event items rule can be narrowed to. */
export const EVENT_ITEM_CATEGORIES = ["venue", "asset", "service"] as const;
export type FeeCategory =
  (typeof FEE_CATEGORIES)[number] | (typeof EVENT_ITEM_CATEGORIES)[number];

/** The categories a rule of this type can name; none when it has one rate. */
export function categoriesFor(
  type: TransactionType | "",
): readonly FeeCategory[] {
  if (type === "event_item") return EVENT_ITEM_CATEGORIES;
  if (type === "" || type === "event" || type === "sponsorship") {
    return FEE_CATEGORIES;
  }
  return [];
}

export interface PlatformFeeConfig {
  id: string;
  name: string;
  transactionType: TransactionType | null;
  category: FeeCategory | null;
  subcategory: string | null;
  percentage: number | null;
  fixedAmount: number | null;
  currency: string;
  priority: number;
  active: boolean;
  effectiveFrom: string;
  effectiveUntil: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export type FeeRulePayload = {
  name: string;
  transactionType?: TransactionType | null;
  category?: FeeCategory | null;
  subcategory?: string | null;
  percentage?: number | null;
  fixedAmount?: number | null;
  priority?: number;
  effectiveFrom?: string;
  effectiveUntil?: string | null;
};

function unwrapList(data: unknown): PlatformFeeConfig[] {
  const record = data as Record<string, unknown> | undefined;
  const raw = record?.data ?? (Array.isArray(data) ? data : []);
  return Array.isArray(raw) ? raw : [];
}

function unwrapOne(data: unknown): PlatformFeeConfig {
  const record = data as Record<string, unknown> | undefined;
  return (record?.data ?? data) as PlatformFeeConfig;
}

function unwrapNullable(data: unknown): PlatformFeeConfig | null {
  const record = data as Record<string, unknown> | undefined;
  return (record?.data ?? null) as PlatformFeeConfig | null;
}

export async function fetchPlatformFeeConfigs(
  includeInactive = false,
): Promise<PlatformFeeConfig[]> {
  const resp = await api.get("/admin/platform-fee-configs", {
    params: includeInactive ? { includeInactive: "true" } : undefined,
  });
  return unwrapList(resp.data);
}

export async function fetchPlatformFeeConfigById(
  id: string,
): Promise<PlatformFeeConfig> {
  const resp = await api.get(`/admin/platform-fee-configs/${id}`);
  return unwrapOne(resp.data);
}

export async function createPlatformFeeConfig(
  payload: FeeRulePayload,
): Promise<PlatformFeeConfig> {
  const resp = await api.post("/admin/platform-fee-configs", payload);
  return unwrapOne(resp.data);
}

export async function updatePlatformFeeConfig(
  id: string,
  payload: Partial<FeeRulePayload> & { active?: boolean },
): Promise<PlatformFeeConfig> {
  const resp = await api.put(`/admin/platform-fee-configs/${id}`, payload);
  return unwrapOne(resp.data);
}

export async function deletePlatformFeeConfig(id: string): Promise<void> {
  await api.delete(`/admin/platform-fee-configs/${id}`);
}

/** Which rule would currently win for this context — the same resolver Central Payment checkout uses. */
export async function previewPlatformFeeConfig(context: {
  transactionType: TransactionType;
  category?: FeeCategory;
  subcategory?: string;
}): Promise<PlatformFeeConfig | null> {
  const resp = await api.get("/admin/platform-fee-configs/preview", {
    params: context,
  });
  return unwrapNullable(resp.data);
}

/** One fee an admin sets, and what it is now. */
export interface FeeSetting {
  key: TransactionType;
  label: string;
  percentage: number | null;
  fixedAmount: number | null;
  /** What applies when no admin has set it. */
  defaultPercentage: number | null;
  rule: { id: string; name: string } | null;
  /** False when the service fee charges new bookings instead of this fee. */
  inForce?: boolean;
}

export async function fetchFeeSettings(): Promise<FeeSetting[]> {
  const resp = await api.get("/admin/platform-fee-configs/settings");
  return resp.data?.data ?? [];
}

export async function saveFeeSetting(
  key: TransactionType,
  percentage: number,
): Promise<FeeSetting> {
  const resp = await api.put(`/admin/platform-fee-configs/settings/${key}`, {
    percentage,
  });
  return resp.data?.data;
}
