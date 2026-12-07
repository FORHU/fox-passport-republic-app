import api from "@/shared/lib/axios";
import type { MatchDeclineReason } from "../lib/matchDeclineReasons";
import {
  Badge,
  PassportStamp,
  PathProgress,
  PATH_COLORS,
  BADGE_COLORS,
} from "../types/gamification";
import { getPathLabel, calculateXPForNextLevel } from "../lib/gamification";

export interface ApiPassport {
  id: string;
  userId: string;
  perks: string[];
  paths: ApiPassportPath[];
  stamps: ApiPassportStamp[];
  userBadges: ApiUserBadge[];
}

export interface ApiPassportPath {
  id: string;
  path: string;
  level: number;
  currentXP: number;
  totalXP: number;
}

export interface ApiPassportStamp {
  id: string;
  bookingId: string;
  eventName: string;
  eventDate: string;
  location: string | null;
  /** The Venue or Place, as it was when attended. */
  locationName?: string | null;
  xpEarned: number;
  imageUrl: string | null;
}

export interface ApiUserBadge {
  id: string;
  badgeId: string;
  earnedAt: string;
  badge: ApiBadge;
}

export interface ApiBadge {
  id: string;
  name: string;
  description: string;
  icon: string;
  color: string | null;
  rarity: string;
  path: string | null;
  criteria: string | null;
}

export async function getMyPassport(): Promise<ApiPassport> {
  const res = await api.get("/passport/me");
  return res.data.data;
}

export async function getAllBadges(): Promise<ApiBadge[]> {
  const res = await api.get("/passport/badges");
  return res.data.data;
}

export async function getUserPassport(userId: string): Promise<ApiPassport> {
  const res = await api.get(`/passport/${userId}`);
  return res.data.data;
}

// Maps API passport paths → FE PathProgress[]
export function mapPaths(apiPaths: ApiPassportPath[]): PathProgress[] {
  return apiPaths.map((p) => {
    const path = p.path as PathProgress["path"];
    const requiredXP = calculateXPForNextLevel(p.level);
    return {
      path,
      level: p.level,
      currentXP: p.currentXP,
      requiredXP,
      totalXP: p.totalXP,
      label: getPathLabel(path, p.level),
      color: PATH_COLORS[path] ?? "#C4E85A",
    };
  });
}

// Maps API stamps → FE PassportStamp[]
export function mapStamps(apiStamps: ApiPassportStamp[]): PassportStamp[] {
  return apiStamps.map((s) => ({
    id: s.id,
    eventId: s.bookingId,
    eventTitle: s.eventName,
    eventDate: new Date(s.eventDate),
    location: s.location ?? "",
    placeName: s.locationName ?? undefined,
    xpEarned: s.xpEarned,
    imageUrl: s.imageUrl ?? undefined,
  }));
}

export async function getOutgoingMatchRequests(): Promise<
  OutgoingMatchGroup[]
> {
  const res = await api.get("/event-templates/matches/outgoing");
  return res.data.data;
}

export async function getIncomingMatchRequests(): Promise<
  IncomingMatchRequest[]
> {
  const res = await api.get("/event-templates/matches/incoming");
  return res.data.data;
}

/** One item in a package, as an invited Supplier previews it. */
export interface MatchPreviewItem {
  id: string;
  type: "asset" | "service" | "venue";
  name: string;
  category: string | null;
  quantity: number | null;
  isOptional: boolean;
  /** The Supplier's answer, or `open` for an item the host hasn't chosen. */
  status: "pending" | "accepted" | "declined" | "secured" | "expired" | "open";
  /** The line this Supplier was asked to join. */
  isYours: boolean;
}

/**
 * The whole package as the Supplier asked to join it sees it before
 * answering (api#600). The only price is their own line's.
 */
export interface MatchPreview {
  request: {
    id: string;
    type: "asset" | "service" | "venue";
    status: string;
    agreedPrice: string;
    currency: string;
  };
  package: {
    id: string;
    name: string;
    description: string;
    category: string;
    status: string;
    city: string | null;
    state: string | null;
    country: string | null;
    placeName: string | null;
    maxAttendees: number | null;
    images: string[];
    cancellationPolicy: { name: string; description: string | null } | null;
    host: { id: string; name: string; imgId: string | null };
  };
  items: MatchPreviewItem[];
}

export async function getMatchPreview(
  matchId: string,
  type: string,
): Promise<MatchPreview> {
  const res = await api.get(`/event-templates/matches/${matchId}/preview`, {
    params: { type },
  });
  return res.data.data;
}

/**
 * Answers a package invite. A decline names a `reason` (api#447); `other`
 * needs a `note`.
 */
export async function respondToMatch(
  matchId: string,
  type: string,
  status: "accepted" | "declined",
  decline?: { reason: MatchDeclineReason; note?: string },
): Promise<void> {
  const note = decline?.note?.trim();
  await api.patch(`/event-templates/matches/${matchId}/respond`, {
    type,
    status,
    ...(status === "declined" && decline
      ? { reason: decline.reason, ...(note ? { note } : {}) }
      : {}),
  });
}

export interface MatchRequestItem {
  id: string;
  matchRequestStatus: "pending" | "accepted" | "declined" | "secured";
  matchedAt: string | null;
  description: string | null;
  /** Why the Provider declined, and their note (api#447). */
  declineReason?: MatchDeclineReason | null;
  declineNote?: string | null;
  date: string | null;
  type: "asset" | "service" | "venue";
  provider: { id: string; name: string; imgId: string | null } | null;
  item: { id: string; name: string } | null;
}

export interface OutgoingMatchGroup {
  templateId: string;
  templateName: string;
  category: string;
  targetCity: string | null;
  targetState: string | null;
  requests: MatchRequestItem[];
}

export interface IncomingMatchRequest extends MatchRequestItem {
  template: {
    id: string;
    name: string;
    category: string;
    targetCity: string | null;
    targetState: string | null;
    owner: { id: string; name: string; imgId: string | null };
  };
}

export interface ClientMatchRequest {
  id: string;
  name: string;
  description: string;
  startAt: string;
  guestCount: number;
  totalAmount: number;
  requestStatus: string;
  eventStatus: string;
  createdAt: string;
  bookingId: string | null;
  bookingStatus: string | null;
  client: { id: string; name: string; imgId: string | null };
  template: { id: string; name: string; category: string } | null;
}

export interface ClientMatchInboxPage {
  data: ClientMatchRequest[];
  total: number;
  hasMore: boolean;
}

export async function getClientMatchRequests(
  limit = 10,
  offset = 0,
): Promise<ClientMatchInboxPage> {
  const res = await api.get("/matches/client-inbox", {
    params: { limit, offset },
  });
  return {
    data: res.data.data,
    total: res.data.total,
    hasMore: res.data.hasMore,
  };
}

// Merges all badge definitions with user's earned badges
export function mapBadges(
  allBadges: ApiBadge[],
  userBadges: ApiUserBadge[],
): Badge[] {
  const earnedMap = new Map(
    userBadges.map((ub) => [ub.badgeId, new Date(ub.earnedAt)]),
  );
  return allBadges.map((b) => ({
    id: b.id,
    name: b.name,
    description: b.description,
    rarity: b.rarity as Badge["rarity"],
    icon: b.icon,
    color: b.color ?? BADGE_COLORS[b.rarity as Badge["rarity"]],
    path: (b.path as Badge["path"]) ?? undefined,
    earnedAt: earnedMap.get(b.id),
  }));
}
