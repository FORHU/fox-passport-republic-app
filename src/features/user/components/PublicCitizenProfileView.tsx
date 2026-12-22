"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { motion } from "motion/react";
import { useQuery } from "@tanstack/react-query";
import { SOCKET_EVENTS, subscribeRealtime } from "@/shared/lib/realtime";
import { toast } from "sonner";
import {
  fetchPublicCitizenProfile,
  PublicCitizenProfile,
  CitizenStamp,
  CitizenBadge,
} from "@/shared/api/citizen";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { isPartnerUser } from "@/shared/auth/roles";
import { Money } from "@/shared/components/ui/Money";
import { VerifiedBadge } from "@/shared/components/ui/VerifiedBadge";
import { BackButton } from "@/shared/components/ui/BackButton";
import { MediaTile } from "@/shared/components/ui/MediaTile";
import { isVideoUrl } from "@/shared/lib/media";
import { ProfilePostViewer, type CitizenPost } from "./ProfilePostViewer";
import FoxStamp, {
  formatStampDate,
} from "@/shared/components/FoxStamp/FoxStamp";
import { rateUnit } from "@/shared/lib/rateUnit";

/** A tile shows only media, so its label carries the text and the counts
 * that sighted mouse users see on hover. */
function postTileLabel(post: CitizenPost): string {
  const text = post.content?.trim() ?? "";
  const snippet = text.length > 60 ? `${text.slice(0, 60).trimEnd()}…` : text;
  const plural = (n: number, word: string) =>
    `${n} ${word}${n === 1 ? "" : "s"}`;
  return [
    snippet ? `Open post: ${snippet}` : "Open post",
    plural(post.likesCount, "like"),
    plural(post.commentsCount, "comment"),
  ].join(" · ");
}

export interface PublicCitizenProfileViewProps {
  followCounts?: { followers: number; following: number };
  isBlocked?: boolean;
  onFollowersClick?: () => void;
  onFollowingClick?: () => void;
  renderFollowButton?: (targetId: string) => React.ReactNode;
  renderBlockMenuButton?: (targetId: string) => React.ReactNode;
  /** Composed from the app layer so this feature doesn't reach into
   * `messages` directly — same reasoning as renderFollowButton/
   * renderBlockMenuButton above. Should open the floating chat panel
   * rather than navigating to /messages. */
  renderMessageButton?: (
    targetId: string,
    targetName: string,
  ) => React.ReactNode;
  /** Reaction and inline comments for a Republic Activity post (api#427),
   * composed from the app layer because they live in `republic`.
   * `trailing` goes at the end of the action row. Without it the post
   * shows plain counts. */
  renderPostActions?: (
    post: CitizenPost,
    trailing?: React.ReactNode,
    /** When the request that returned `post` started (ms), so fresher
     * counts can replace older ones without undoing a newer reaction. */
    requestedAt?: number,
  ) => React.ReactNode;
  /** A post's live like or comment count, for the media tiles. */
  renderPostCount?: (
    post: CitizenPost,
    kind: "likes" | "comments",
  ) => React.ReactNode;
}

const FALLBACK_AVATAR =
  "https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?q=80&w=400&auto=format&fit=crop";

function getAvatarUrl(imgId?: string | null): string {
  if (!imgId) return FALLBACK_AVATAR;
  if (imgId.startsWith("http://") || imgId.startsWith("https://")) return imgId;
  return `https://fox-passport-republic-assets.s3.ap-southeast-1.amazonaws.com/${imgId}`;
}

const RARITY_COLORS: Record<
  string,
  { badge: string; text: string; border: string }
> = {
  legendary: {
    badge: "bg-gold-tint",
    text: "text-gold",
    border: "border-gold-edge",
  },
  epic: {
    badge: "bg-purple-500/20",
    text: "text-purple-300",
    border: "border-purple-400/50",
  },
  rare: {
    badge: "bg-sky-500/20",
    text: "text-sky-300",
    border: "border-sky-400/50",
  },
  common: {
    badge: "bg-zinc-800",
    text: "text-zinc-300",
    border: "border-zinc-700",
  },
};

function viewInFeed(postId: string) {
  return (
    <Link
      href={`/republic?postId=${postId}`}
      className="text-lime-400 hover:underline font-bold text-xs"
    >
      View in Feed →
    </Link>
  );
}

type ProfileTab = "activity" | "stamps" | "badges" | "offerings";

export default function PublicCitizenProfileView({
  followCounts,
  isBlocked,
  onFollowersClick,
  onFollowingClick,
  renderFollowButton,
  renderBlockMenuButton,
  renderMessageButton,
  renderPostActions,
  renderPostCount,
}: PublicCitizenProfileViewProps) {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { user: currentUser } = useAuthStore();
  // Posts first: a profile opens on Republic Activity, even when empty —
  // its empty state explains why, so the default never shifts per profile.
  const [activeTab, setActiveTab] = useState<ProfileTab>("activity");
  // Which media post is open in the viewer (an index into mediaPosts).
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  const {
    data: profile,
    isLoading,
    isError,
    refetch: refetchProfile,
  } = useQuery<PublicCitizenProfile & { requestedAt: number }>({
    queryKey: ["publicCitizenProfile", id],
    queryFn: async () => {
      const requestedAt = Date.now();
      return { ...(await fetchPublicCitizenProfile(id)), requestedAt };
    },
    // Live, not cached for minutes: a post made, edited or deleted in the
    // Republic (or on another device or browser tab) must show on the
    // passport when you come to it, and the posts carry your own reactions.
    // The cached copy still paints at once while this refetches.
    staleTime: 0,
    refetchOnMount: "always",
    refetchOnWindowFocus: true,
  });

  // Live: when this person publishes a public post anywhere, show it here
  // without a reload (api#427). The event names the author, nothing more.
  const profileId = profile?.id;
  React.useEffect(() => {
    if (!profileId) return;
    return subscribeRealtime<{ authorId?: string }>(
      SOCKET_EVENTS.FEED_NEW,
      (payload) => {
        if (payload?.authorId === profileId) void refetchProfile();
      },
    );
  }, [profileId, refetchProfile]);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-black text-white pt-24 pb-20 px-4">
        <div className="max-w-4xl mx-auto space-y-6 animate-pulse">
          <div className="h-8 w-32 bg-zinc-800 rounded-lg" />
          <div className="h-64 bg-zinc-900/80 rounded-3xl border border-zinc-800" />
          <div className="grid grid-cols-3 gap-4">
            <div className="h-20 bg-zinc-900 rounded-2xl" />
            <div className="h-20 bg-zinc-900 rounded-2xl" />
            <div className="h-20 bg-zinc-900 rounded-2xl" />
          </div>
          <div className="h-80 bg-zinc-900/60 rounded-3xl" />
        </div>
      </div>
    );
  }

  if (isError || !profile) {
    return (
      <div className="min-h-screen bg-black text-white flex flex-col items-center justify-center p-6 text-center">
        <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mb-4">
          <span className="material-symbols-outlined text-3xl">person_off</span>
        </div>
        <h1 className="text-xl font-bold mb-2">Citizen Profile Not Found</h1>
        <p className="text-zinc-400 text-sm max-w-md mb-6">
          This citizen may not exist, has changed their handle, or their
          passport is private.
        </p>
        <button
          onClick={() => router.push("/republic")}
          className="px-5 py-2.5 rounded-xl bg-lime-400 text-black font-black text-sm hover:bg-lime-300 transition-colors"
        >
          Return to Republic Feed
        </button>
      </div>
    );
  }

  const isPartner = isPartnerUser(profile);

  const stamps = profile.passport?.stamps ?? [];
  const badges = profile.passport?.userBadges ?? [];
  const posts = profile.posts ?? [];
  const mediaPosts = posts.filter((p) => (p.mediaUrls?.length ?? 0) > 0);
  const textPosts = posts.filter((p) => !p.mediaUrls?.length);
  const hasOfferings =
    (profile.venues?.length ?? 0) > 0 ||
    (profile.assets?.length ?? 0) > 0 ||
    (profile.services?.length ?? 0) > 0;

  const isMe = currentUser?.id === profile.id;

  const handleShare = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(window.location.href);
      toast.success("Profile link copied to clipboard!");
    }
  };

  return (
    <div className="min-h-screen bg-canvas text-white pt-20 pb-28 px-4 sm:px-6 selection:bg-lime-400 selection:text-black">
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Navigation Breadcrumb */}
        <div className="flex items-center justify-between">
          <BackButton variant="label" fallback="/republic" />
          <button
            onClick={handleShare}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-zinc-900 border border-zinc-800 text-xs text-zinc-300 hover:text-white hover:border-zinc-700 transition-colors"
          >
            <span className="material-symbols-outlined text-[14px]">share</span>
            Share Profile
          </button>
        </div>

        {/* ── CITIZEN PASSPORT HERO CARD ──────────────────────────────── */}
        <div
          className={`relative overflow-hidden rounded-3xl p-6 sm:p-8 border backdrop-blur-xl ${
            isPartner
              ? "bg-gradient-to-br from-gold-tint via-zinc-950 to-zinc-900/80 border-gold-edge"
              : "bg-zinc-950/80 border-zinc-800/80 shadow-2xl"
          }`}
        >
          {/* Subtle Republic background seal */}
          <div className="absolute top-0 right-0 -mt-8 -mr-8 w-64 h-64 rounded-full bg-radial from-white/[0.03] to-transparent pointer-events-none" />

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 relative z-10">
            {/* Citizen Avatar */}
            <div className="relative shrink-0">
              <div
                className={`w-24 h-24 sm:w-28 sm:h-28 rounded-3xl overflow-hidden p-1 ${
                  isPartner
                    ? "gold-foil-pill"
                    : "bg-gradient-to-b from-lime-400 to-emerald-600"
                }`}
              >
                <img
                  src={getAvatarUrl(profile.imgId)}
                  alt={profile.name}
                  className="w-full h-full object-cover rounded-[22px]"
                />
              </div>
            </div>

            {/* Profile Info & Roles */}
            <div className="flex-1 space-y-2.5">
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="text-2xl sm:text-3xl font-black tracking-tight text-white">
                  {profile.name}
                </h1>
                <VerifiedBadge verifiedAt={profile.identityVerifiedAt} />
                {isPartner && (
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-black gold-foil-pill border shadow-sm">
                    <span className="material-symbols-outlined text-[14px]">
                      verified
                    </span>
                    Partner Foxer
                  </span>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-zinc-400">
                {profile.username && (
                  <span className="font-semibold text-zinc-300">
                    @{profile.username}
                  </span>
                )}
                {(profile.city || profile.country) && (
                  <span className="flex items-center gap-1 text-zinc-400">
                    <span className="material-symbols-outlined text-[14px]">
                      location_on
                    </span>
                    {[profile.city, profile.country].filter(Boolean).join(", ")}
                  </span>
                )}
                <span className="flex items-center gap-1 text-zinc-400">
                  <span className="material-symbols-outlined text-[14px]">
                    calendar_today
                  </span>
                  Citizen since {new Date(profile.createdAt).getFullYear()}
                </span>
                {followCounts && (
                  <span className="flex items-center gap-2 text-zinc-400 pl-1 border-l border-zinc-700 ml-1">
                    <button
                      onClick={onFollowersClick}
                      className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
                    >
                      <strong className="text-white">
                        {followCounts.followers}
                      </strong>{" "}
                      Followers
                    </button>
                    <button
                      onClick={onFollowingClick}
                      className="flex items-center gap-1 hover:text-white transition-colors cursor-pointer"
                    >
                      <strong className="text-white">
                        {followCounts.following}
                      </strong>{" "}
                      Following
                    </button>
                  </span>
                )}
              </div>

              {/* Role Badges */}
              <div className="flex flex-wrap gap-1.5 pt-1">
                {profile.roleType?.map((r) => {
                  const isInv = r === "investor";
                  return (
                    <span
                      key={r}
                      className={`px-2.5 py-0.5 rounded-lg text-xs font-bold uppercase tracking-wider border ${
                        isInv
                          ? "gold-foil-pill"
                          : "bg-zinc-900 text-zinc-300 border-zinc-800"
                      }`}
                    >
                      {isInv ? "Partner Foxer" : r.replace("Foxer", " Foxer")}
                    </span>
                  );
                })}
                {profile.foxerSpecializations?.map((spec) => (
                  <span
                    key={spec.id}
                    className="px-2 py-0.5 rounded-lg text-[11px] font-semibold bg-white/5 border border-white/10 text-white/70"
                  >
                    {spec.category.replace(/_/g, " ")}
                  </span>
                ))}
              </div>
            </div>

            {/* CTAs */}
            <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 sm:pt-1 sm:self-start">
              {!isMe && (
                <>
                  {!isBlocked && (
                    <>
                      {renderFollowButton?.(profile.id)}
                      {renderMessageButton?.(profile.id, profile.name)}
                    </>
                  )}
                  {renderBlockMenuButton?.(profile.id)}
                </>
              )}
              {/* The passport link sits in the tab row, as "Passport Hub". */}
              {isMe && (
                <Link
                  href="/user/settings"
                  className="w-full sm:w-auto px-5 py-2.5 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-white font-bold text-xs flex items-center justify-center gap-2 transition-colors"
                >
                  <span
                    className="material-symbols-outlined text-[16px]"
                    aria-hidden="true"
                  >
                    settings
                  </span>
                  Account settings
                </Link>
              )}
            </div>
          </div>
        </div>

        {/* ── STATS COUNTER BAR ─────────────────────────────────────── */}
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
          <div className="rounded-2xl bg-zinc-950/60 border border-zinc-800/80 p-4 text-center">
            <div className="flex items-center justify-center gap-1.5 text-gold text-xs font-bold uppercase tracking-wider mb-1">
              <span className="material-symbols-outlined gold-foil text-[16px]">
                verified
              </span>
              Venue Stamps
            </div>
            <div className="text-2xl font-black text-white">
              {stamps.length}
            </div>
          </div>

          <div className="rounded-2xl bg-zinc-950/60 border border-zinc-800/80 p-4 text-center">
            <div className="flex items-center justify-center gap-1.5 text-purple-400 text-xs font-bold uppercase tracking-wider mb-1">
              <span className="material-symbols-outlined text-[16px]">
                award_star
              </span>
              Badges
            </div>
            <div className="text-2xl font-black text-white">
              {badges.length}
            </div>
          </div>

          <div className="rounded-2xl bg-zinc-950/60 border border-zinc-800/80 p-4 text-center">
            <div className="flex items-center justify-center gap-1.5 text-sky-400 text-xs font-bold uppercase tracking-wider mb-1">
              <span className="material-symbols-outlined text-[16px]">
                forum
              </span>
              Feed Posts
            </div>
            <div className="text-2xl font-black text-white">
              {profile._count?.posts ?? posts.length}
            </div>
          </div>
        </div>

        {/* ── INTERACTIVE TABS HEADER ────────────────────────────────── */}
        <div className="sticky top-0 z-20 flex border-b border-zinc-800/80 gap-6 overflow-x-auto scrollbar-none text-sm font-bold bg-canvas/95 backdrop-blur-xl pt-2">
          <button
            onClick={() => setActiveTab("activity")}
            className={`pb-3 flex items-center gap-2 transition-colors relative ${
              activeTab === "activity"
                ? "text-lime-400"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              dynamic_feed
            </span>
            Republic Activity ({posts.length})
            {activeTab === "activity" && (
              <motion.div
                layoutId="activeCitizenTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-lime-400"
              />
            )}
          </button>

          <button
            onClick={() => setActiveTab("stamps")}
            className={`pb-3 flex items-center gap-2 transition-colors relative ${
              activeTab === "stamps"
                ? "text-lime-400"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              verified
            </span>
            Venue Stamps ({stamps.length})
            {activeTab === "stamps" && (
              <motion.div
                layoutId="activeCitizenTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-lime-400"
              />
            )}
          </button>

          <button
            onClick={() => setActiveTab("badges")}
            className={`pb-3 flex items-center gap-2 transition-colors relative ${
              activeTab === "badges"
                ? "text-lime-400"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            <span className="material-symbols-outlined text-[18px]">
              military_tech
            </span>
            Milestone Badges ({badges.length})
            {activeTab === "badges" && (
              <motion.div
                layoutId="activeCitizenTab"
                className="absolute bottom-0 left-0 right-0 h-0.5 bg-lime-400"
              />
            )}
          </button>

          {/* Not a tab: opens the whole passport (stamps, badges, milestones,
              rewards, leaderboards, matches) on its own page, hence the ↗. */}
          {isMe && (
            <Link
              href="/user/passport"
              className="pb-3 flex shrink-0 items-center gap-2 text-zinc-400 hover:text-white transition-colors"
            >
              <span
                className="material-symbols-outlined text-[18px]"
                aria-hidden="true"
              >
                badge
              </span>
              Passport Hub
              <span
                className="material-symbols-outlined text-[16px]"
                aria-hidden="true"
              >
                arrow_outward
              </span>
            </Link>
          )}

          {hasOfferings && (
            <button
              onClick={() => setActiveTab("offerings")}
              className={`pb-3 flex items-center gap-2 transition-colors relative ${
                activeTab === "offerings"
                  ? "text-lime-400"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              <span className="material-symbols-outlined text-[18px]">
                storefront
              </span>
              Offerings
              {activeTab === "offerings" && (
                <motion.div
                  layoutId="activeCitizenTab"
                  className="absolute bottom-0 left-0 right-0 h-0.5 bg-lime-400"
                />
              )}
            </button>
          )}
        </div>

        {/* ── TAB CONTENT PANELS ─────────────────────────────────────── */}
        <div>
          {/* TAB 2: VENUE STAMPS */}
          {activeTab === "stamps" && (
            <div className="space-y-4">
              {stamps.length === 0 ? (
                <div className="rounded-3xl bg-zinc-950/40 border border-zinc-800/80 p-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mx-auto mb-3">
                    <span className="material-symbols-outlined text-3xl">
                      verified
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">
                    No Venue Stamps Yet
                  </h3>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                    Attending events at verified Republic partner venues unlocks
                    authentic collectible passport stamps.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {stamps.map((stamp: CitizenStamp) => {
                    // The fox stamp (app#457). Someone else's profile has no
                    // date (see CitizenStamp), so its second line is the city.
                    const stampPlace =
                      stamp.locationName ??
                      stamp.venue?.name ??
                      "Private place";
                    const stampDetail = stamp.eventDate
                      ? formatStampDate(stamp.eventDate)
                      : (stamp.locationCity ?? stamp.venue?.city);

                    return (
                      <div
                        key={stamp.id}
                        className="group relative rounded-2xl bg-zinc-950/70 border border-zinc-800/80 hover:border-gold-edge p-4 transition-all flex flex-col"
                      >
                        <div className="flex justify-center mb-3 group-hover:scale-105 transition-transform">
                          <FoxStamp
                            placeName={stampPlace}
                            detail={stampDetail}
                            size={180}
                          />
                        </div>
                        <div className="flex items-center gap-3 mb-3">
                          <div className="min-w-0 flex-1">
                            <h4 className="font-bold text-sm text-white truncate group-hover:text-gold transition-colors">
                              {stamp.venue?.name ??
                                stamp.eventName ??
                                "Venue stamp"}
                            </h4>
                            <p className="text-xs text-zinc-400 truncate">
                              {stamp.venue?.city ||
                                stamp.location ||
                                "Republic Venue"}
                            </p>
                          </div>
                        </div>

                        {/* The event and its date come only on the person's
                            own profile (see CitizenStamp). */}
                        {(stamp.eventName || stamp.eventDate) && (
                          <div className="mt-auto pt-2 border-t border-zinc-900 flex items-center justify-between text-[11px] text-zinc-500">
                            <span>{stamp.eventName}</span>
                            {stamp.eventDate && (
                              <span>
                                {new Date(stamp.eventDate).toLocaleDateString(
                                  "en-US",
                                  {
                                    month: "short",
                                    day: "numeric",
                                    year: "numeric",
                                  },
                                )}
                              </span>
                            )}
                          </div>
                        )}

                        {stamp.venueId && (
                          <Link
                            href={`/venues/${stamp.venueId}`}
                            className="absolute inset-0 rounded-2xl"
                            title="View Venue"
                          />
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 3: MILESTONE BADGES */}
          {activeTab === "badges" && (
            <div className="space-y-4">
              {badges.length === 0 ? (
                <div className="rounded-3xl bg-zinc-950/40 border border-zinc-800/80 p-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mx-auto mb-3">
                    <span className="material-symbols-outlined text-3xl">
                      military_tech
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">
                    No Badges Earned Yet
                  </h3>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                    Milestone badges are awarded for exploring multiple venues,
                    creating community posts, and climbing citizen tiers.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-4">
                  {badges.map((ub: CitizenBadge) => {
                    const rarity = ub.badge.rarity?.toLowerCase() || "common";
                    const styling =
                      RARITY_COLORS[rarity] || RARITY_COLORS.common;

                    return (
                      <div
                        key={ub.id}
                        className={`rounded-2xl bg-zinc-950/70 p-4 border transition-all ${styling.border} flex items-start gap-3.5`}
                      >
                        <div
                          className={`w-12 h-12 rounded-xl flex items-center justify-center text-xl shrink-0 ${styling.badge} ${styling.text}`}
                        >
                          <span className="material-symbols-outlined text-2xl">
                            {ub.badge.icon || "military_tech"}
                          </span>
                        </div>

                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <h4 className="font-bold text-sm text-white">
                              {ub.badge.name}
                            </h4>
                            <span
                              className={`text-[9px] font-black uppercase tracking-wider px-1.5 py-0.2 rounded ${styling.badge} ${styling.text}`}
                            >
                              {rarity}
                            </span>
                          </div>
                          <p className="text-xs text-zinc-400 line-clamp-2 leading-relaxed">
                            {ub.badge.description}
                          </p>
                          <p className="text-[10px] text-zinc-500 pt-0.5">
                            Unlocked{" "}
                            {new Date(ub.earnedAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB 1: REPUBLIC ACTIVITY & POSTS (default) */}
          {activeTab === "activity" && (
            <div className="space-y-4">
              {posts.length === 0 ? (
                <div className="rounded-3xl bg-zinc-950/40 border border-zinc-800/80 p-12 text-center">
                  <div className="w-16 h-16 rounded-full bg-zinc-900 border border-zinc-800 flex items-center justify-center text-zinc-500 mx-auto mb-3">
                    <span className="material-symbols-outlined text-3xl">
                      chat
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white mb-1">
                    No Republic Posts Yet
                  </h3>
                  <p className="text-xs text-zinc-400 max-w-sm mx-auto">
                    This citizen hasn&apos;t shared any experiences or
                    announcements in the Republic Foxer feed yet.
                  </p>
                </div>
              ) : (
                <>
                  {/* Media first: one square tile per post, showing its
                      first item. A tile opens the post in a viewer on this
                      page, where videos play. */}
                  {mediaPosts.length > 0 && (
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 sm:gap-2">
                      {mediaPosts.map((post, i) => (
                        <button
                          key={post.id}
                          type="button"
                          onClick={() => setViewerIndex(i)}
                          aria-label={postTileLabel(post)}
                          className="group relative aspect-square overflow-hidden rounded-xl bg-zinc-900 outline-none focus-visible:ring-2 focus-visible:ring-lime-400 cursor-pointer"
                        >
                          {/* The ▶ sits in the corner, not the centre, so
                              the hover counts never cover it. */}
                          <MediaTile
                            url={post.mediaUrls[0]}
                            sizes="(max-width: 640px) 50vw, 300px"
                            className="transition-transform duration-300 group-hover:scale-105"
                            showPlayBadge={false}
                          />
                          <div
                            className="pointer-events-none absolute top-2 right-2 flex gap-1 text-white drop-shadow-[0_1px_2px_rgba(0,0,0,0.8)]"
                            aria-hidden
                          >
                            {isVideoUrl(post.mediaUrls[0]) && (
                              <span
                                data-testid="video-icon"
                                className="material-symbols-outlined text-[22px]"
                              >
                                play_circle
                              </span>
                            )}
                            {post.mediaUrls.length > 1 && (
                              <span
                                data-testid="multiple-media-icon"
                                className="material-symbols-outlined text-[20px]"
                              >
                                photo_library
                              </span>
                            )}
                          </div>
                          <div
                            className="absolute inset-0 flex items-center justify-center gap-4 bg-black/50 text-sm font-bold text-white opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
                            aria-hidden
                          >
                            <span className="flex items-center gap-1">
                              <span className="material-symbols-outlined text-[18px]">
                                favorite
                              </span>
                              {renderPostCount
                                ? renderPostCount(post, "likes")
                                : post.likesCount}
                            </span>
                            <span className="flex items-center gap-1">
                              <span className="material-symbols-outlined text-[18px]">
                                chat_bubble
                              </span>
                              {renderPostCount
                                ? renderPostCount(post, "comments")
                                : post.commentsCount}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}

                  {viewerIndex !== null && (
                    <ProfilePostViewer
                      posts={mediaPosts}
                      startIndex={viewerIndex}
                      onClose={() => setViewerIndex(null)}
                      renderPostActions={
                        renderPostActions &&
                        ((p) =>
                          renderPostActions(p, undefined, profile.requestedAt))
                      }
                    />
                  )}

                  {textPosts.length > 0 && mediaPosts.length > 0 && (
                    <h3 className="pt-4 text-sm font-bold text-zinc-300 uppercase tracking-wider">
                      Posts
                    </h3>
                  )}

                  <div className="space-y-3">
                    {textPosts.map((post) => (
                      <div
                        key={post.id}
                        className="rounded-2xl bg-zinc-950/70 border border-zinc-800/80 hover:border-zinc-700 p-4 transition-all"
                      >
                        <div className="flex items-center justify-between text-xs text-zinc-400 mb-2">
                          <span className="px-2 py-0.5 rounded-full bg-zinc-900 text-zinc-300 font-bold uppercase text-[10px] border border-zinc-800">
                            {post.type.replace(/_/g, " ")}
                          </span>
                          <span>
                            {new Date(post.createdAt).toLocaleDateString(
                              "en-US",
                              {
                                month: "short",
                                day: "numeric",
                                year: "numeric",
                              },
                            )}
                          </span>
                        </div>

                        <p className="text-sm text-zinc-200 whitespace-pre-line mb-3 leading-relaxed">
                          {post.content}
                        </p>

                        {/* Engagement strip: react and comment here
                            (api#427), or plain counts without the
                            republic feature composed in. */}
                        {renderPostActions ? (
                          <div className="pt-2.5 border-t border-zinc-900">
                            {renderPostActions(
                              post,
                              viewInFeed(post.id),
                              profile.requestedAt,
                            )}
                          </div>
                        ) : (
                          <div className="flex items-center justify-between pt-2.5 border-t border-zinc-900 text-xs text-zinc-400">
                            <div className="flex items-center gap-4">
                              <span className="flex items-center gap-1">
                                <span className="material-symbols-outlined text-[16px]">
                                  favorite
                                </span>
                                {post.likesCount}
                              </span>
                              <span className="flex items-center gap-1">
                                <span className="material-symbols-outlined text-[16px]">
                                  chat_bubble
                                </span>
                                {post.commentsCount}
                              </span>
                            </div>
                            {viewInFeed(post.id)}
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          )}

          {/* TAB 4: OFFERINGS */}
          {activeTab === "offerings" && hasOfferings && (
            <div className="space-y-6">
              {/* Venues */}
              {(profile.venues?.length ?? 0) > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">
                      domain
                    </span>
                    Venues Hosted
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {profile.venues?.map((v) => (
                      <Link
                        key={v.id}
                        href={`/venues/${v.id}`}
                        className="group rounded-2xl bg-zinc-950/70 border border-zinc-800/80 hover:border-lime-400/50 p-3 transition-all flex gap-3"
                      >
                        <div className="w-20 h-20 rounded-xl overflow-hidden bg-zinc-900 shrink-0">
                          {v.images?.[0]?.url ? (
                            <img
                              src={v.images[0].url}
                              alt={v.name}
                              className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-600">
                              <span className="material-symbols-outlined">
                                domain
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-sm text-white truncate group-hover:text-lime-400 transition-colors">
                            {v.name}
                          </h4>
                          <p className="text-xs text-zinc-400">{v.city}</p>
                          <p className="text-xs font-bold text-lime-400 mt-1">
                            <Money amount={v.price} /> / {rateUnit(v.billingRate)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Services */}
              {(profile.services?.length ?? 0) > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">
                      stars
                    </span>
                    Talent & Services
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {profile.services?.map((s) => (
                      <Link
                        key={s.id}
                        href={`/booking/service/${s.id}`}
                        className="group rounded-2xl bg-zinc-950/70 border border-zinc-800/80 hover:border-lime-400/50 p-3 transition-all flex gap-3"
                      >
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-zinc-900 shrink-0">
                          {s.images?.[0]?.url ? (
                            <img
                              src={s.images[0].url}
                              alt={s.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-600">
                              <span className="material-symbols-outlined">
                                work
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-sm text-white truncate group-hover:text-lime-400 transition-colors">
                            {s.name}
                          </h4>
                          <p className="text-xs text-zinc-400 capitalize">
                            {s.category.replace(/_/g, " ")}
                          </p>
                          <p className="text-xs font-bold text-lime-400 mt-1">
                            <Money amount={s.price} /> / {rateUnit(s.billingRate)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}

              {/* Gear */}
              {(profile.assets?.length ?? 0) > 0 && (
                <div className="space-y-3">
                  <h3 className="text-sm font-bold text-zinc-300 uppercase tracking-wider flex items-center gap-1.5">
                    <span className="material-symbols-outlined text-[16px]">
                      devices
                    </span>
                    Equipment & Equipment
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {profile.assets?.map((a) => (
                      <Link
                        key={a.id}
                        href={`/booking/asset/${a.id}`}
                        className="group rounded-2xl bg-zinc-950/70 border border-zinc-800/80 hover:border-lime-400/50 p-3 transition-all flex gap-3"
                      >
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-zinc-900 shrink-0">
                          {a.images?.[0]?.url ? (
                            <img
                              src={a.images[0].url}
                              alt={a.name}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-zinc-600">
                              <span className="material-symbols-outlined">
                                videocam
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-sm text-white truncate group-hover:text-lime-400 transition-colors">
                            {a.name}
                          </h4>
                          <p className="text-xs text-zinc-400 capitalize">
                            {a.category.replace(/_/g, " ")}
                          </p>
                          <p className="text-xs font-bold text-lime-400 mt-1">
                            <Money amount={a.price} /> / {rateUnit(a.billingRate)}
                          </p>
                        </div>
                      </Link>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
