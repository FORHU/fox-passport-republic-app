import Link from "next/link";
import Image from "next/image";
import type { ReactNode } from "react";
import { Award } from "lucide-react";
import { FeedAuthor } from "../types";
import { isPartnerUser } from "@/shared/auth/roles";
import { Badge } from "@/shared/components/ui/badge";
import { useAuthStore } from "@/shared/auth/useAuthStore";

interface AuthorPassportPopoverProps {
  author: FeedAuthor;
  createdAt: string;
  isFollowingAuthor?: boolean;
  followersCount?: number;
  /** Rendered at the end of the badges/follow row — the post-level "..."
   * menu (Edit/Delete/Save/Report), kept as a slot here so it sits in the
   * same header row as everything else instead of floating separately. */
  optionsMenu?: ReactNode;
  followButtonSlot?: ReactNode;
  messageButtonSlot?: ReactNode;
}

/** A link to the author's profile, or plain text when there is none. */
function ProfileLink({
  userId,
  deleted,
  className,
  children,
}: {
  userId: string;
  deleted: boolean;
  className: string;
  children: ReactNode;
}) {
  return deleted ? (
    <span className={className}>{children}</span>
  ) : (
    <Link href={`/user/${userId}`} className={className}>
      {children}
    </Link>
  );
}

export function AuthorPassportPopover({
  author,
  createdAt,
  followersCount,
  optionsMenu,
  followButtonSlot,
  messageButtonSlot,
}: AuthorPassportPopoverProps) {
  const rawImg = author.imgId;
  const avatarUrl = rawImg
    ? rawImg.startsWith("http://") || rawImg.startsWith("https://")
      ? rawImg
      : `https://fox-passport-republic-assets.s3.ap-southeast-1.amazonaws.com/${rawImg}`
    : null;

  const initial = author.name ? author.name.charAt(0).toUpperCase() : "?";

  const isPartner = isPartnerUser(author);

  const dateFormatted = new Date(createdAt).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
  });

  const badges = author.passport?.userBadges?.map((ub) => ub.badge) ?? [];
  const stampsCount = author.passport?.stamps?.length ?? 0;

  const currentUserId = useAuthStore((state) => state.user?.id);
  const isSelf = currentUserId === author.id;
  // A deleted account's profile answers 404 (api#794): show the name, link
  // nowhere, and offer no follow or message (app#628).
  const isDeleted = author.isDeleted === true;

  return (
    <div className="flex items-center justify-between w-full">
      <div className="flex items-center gap-3">
        {/* Avatar */}
        <ProfileLink
          userId={author.id}
          deleted={isDeleted}
          className="relative group block"
        >
          <div
            className={`relative w-11 h-11 rounded-full overflow-hidden flex items-center justify-center font-bold text-sm transition-transform group-hover:scale-105 ${
              isPartner
                ? "ring-2 ring-amber-400 bg-amber-950/40 text-amber-300"
                : "ring-2 ring-lime-400/40 bg-zinc-800 text-lime-400"
            }`}
          >
            {avatarUrl ? (
              <Image
                src={avatarUrl}
                alt={author.name}
                fill
                sizes="44px"
                className="object-cover"
              />
            ) : (
              initial
            )}
          </div>
        </ProfileLink>

        {/* Name and Metadata */}
        <div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <ProfileLink
              userId={author.id}
              deleted={isDeleted}
              className={
                isDeleted
                  ? "font-bold text-zinc-400 text-sm"
                  : "font-bold text-white text-sm hover:text-lime-400 hover:underline transition-colors"
              }
            >
              {author.name}
            </ProfileLink>
            {isPartner && <Badge variant="partner">Partner Foxer</Badge>}
            {!isPartner && author.roleType?.length > 0 && (
              <Badge variant="neutral">
                {author.roleType[0].replace("Foxer", " Foxer")}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-2 text-xs text-zinc-400 mt-0.5">
            <span>{author.username ? `@${author.username}` : "Citizen"}</span>
            <span>•</span>
            <span>{dateFormatted}</span>

            {typeof followersCount === "number" && (
              <>
                <span>•</span>
                <span>
                  {followersCount}{" "}
                  {followersCount === 1 ? "Follower" : "Followers"}
                </span>
              </>
            )}

            {stampsCount > 0 && (
              <>
                <span>•</span>
                <span className="inline-flex items-center gap-1 text-[11px] text-gold font-medium">
                  <Award
                    className="h-[13px] w-[13px] gold-foil-svg"
                    strokeWidth={2}
                  />
                  {stampsCount} {stampsCount === 1 ? "Stamp" : "Stamps"}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Badges preview & Follow */}
      <div className="flex items-center gap-4">
        {badges.length > 0 && (
          <div className="hidden sm:flex items-center gap-2.5">
            {badges.slice(0, 2).map((b) => (
              <span
                key={b.id}
                title={b.name}
                className="flex items-center justify-center text-green-400"
              >
                <span className="material-symbols-outlined text-[18px]">
                  {b.icon || "star"}
                </span>
              </span>
            ))}
          </div>
        )}
        {!isSelf && !isDeleted && messageButtonSlot}
        {!isDeleted && followButtonSlot}
        {optionsMenu}
      </div>
    </div>
  );
}
