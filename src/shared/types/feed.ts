export type PostType =
  | "citizen_experience"
  | "review_share"
  | "venue_spotlight"
  | "gear_offering"
  | "service_offering"
  | "event_announcement"
  | "partner_announcement"
  | "poll";

export interface PollOption {
  id: string;
  label: string;
  position: number;
  votesCount: number;
  votes: Array<{ userId: string }>;
}

export interface Poll {
  id: string;
  options: PollOption[];
}

export type FeedTab = "all" | "community" | "marketplace" | "partners";

export type PostVisibility = "public" | "followers" | "only_me";

export type ReactionType = "like" | "love" | "haha" | "wow" | "sad" | "angry";

export interface ReactionBreakdownEntry {
  type: ReactionType;
  count: number;
}

// A citizen pinned to a specific spot on a photo/video in a post — distinct
// from @mentions, which link a username inside the post's text content.
export interface MediaTag {
  id: string;
  mediaUrl: string;
  userId: string;
  /** 0-100, percentage from the left edge of the media — resolution
   * independent so it still lines up on a responsively-sized <img>. */
  x: number;
  /** 0-100, percentage from the top edge. */
  y: number;
  createdAt: string;
  user: {
    id: string;
    name: string;
    /** The tagged account was deleted (api#794): not linked. */
    isDeleted?: boolean;
    username?: string | null;
    imgId?: string | null;
  };
}

export interface FeedAuthor {
  id: string;
  name: string;
  /** The account was deleted (api#794): shown as "Deleted User", not linked. */
  isDeleted?: boolean;
  username?: string | null;
  imgId?: string | null;
  roleType: string[];
  systemRole: string;
  passport?: {
    id: string;
    paths: Array<{
      path: string;
      level: number;
      totalXP: number;
    }>;
    userBadges: Array<{
      badge: {
        id: string;
        name: string;
        icon: string;
        color?: string | null;
        rarity: string;
      };
    }>;
    stamps?: Array<{
      id: string;
      eventName: string;
      imageUrl?: string | null;
      venueId?: string | null;
    }>;
  } | null;
}

export interface FeedPost {
  location?: PostLocation | null;
  id: string;
  authorId: string;
  type: PostType;
  tab: FeedTab;
  content: string;
  mediaUrls: string[];
  visibility?: PostVisibility;
  venueId?: string | null;
  assetId?: string | null;
  serviceId?: string | null;
  eventId?: string | null;
  reviewId?: string | null;
  stampId?: string | null;
  originalPostId?: string | null;
  likesCount: number;
  commentsCount: number;
  /** Distinct signed-in users who shared it (copy link, Facebook, event
   * page); each user counts once. */
  sharesCount: number;
  /** Times the post was sent in a message. */
  sendsCount?: number;
  repostsCount?: number;
  /** Distinct signed-in viewers other than the author. */
  viewsCount?: number;
  isPinned: boolean;
  /** For you only: an older post brought back into the mix ("From earlier"). */
  resurfaced?: boolean;
  /** For you only: this session's one featured post. Absent in Recent. */
  isFeatured?: boolean;
  isLikedByMe?: boolean;
  /** The viewer has already shared it, so sharing again won't count. */
  isSharedByMe?: boolean;
  myReaction?: ReactionType | null;
  isFollowingAuthor?: boolean;
  isSavedByMe?: boolean;
  mediaTags?: MediaTag[];
  editedAt?: string | null;
  createdAt: string;
  author: FeedAuthor;
  originalPost?: {
    id: string;
    content: string;
    mediaUrls: string[];
    type: PostType;
    createdAt: string;
    author: {
      id: string;
      name: string;
      username?: string | null;
      imgId?: string | null;
    };
  } | null;
  venue?: {
    id: string;
    name: string;
    category: string;
    price: number | string;
    billingRate: string;
    capacity: number;
    city: string;
    state?: string | null;
    stampIconUrl?: string | null;
    images?: Array<{ id: string; url: string }>;
  } | null;
  asset?: {
    id: string;
    name: string;
    category: string;
    price: number | string;
    billingRate: string;
    condition: string;
    city?: string | null;
    images?: Array<{ id: string; url: string }>;
  } | null;
  service?: {
    id: string;
    name: string;
    category: string;
    price: number | string;
    billingRate: string;
    city: string;
    tags?: string[];
    images?: Array<{ id: string; url: string }>;
  } | null;
  event?: {
    id: string;
    name: string;
    description: string;
    eventCategory: string;
    startAt: string;
    endAt: string;
    guestCount: number;
    totalAmount: number | string;
    targetCity?: string | null;
  } | null;
  review?: {
    id: string;
    rating: number;
    comment?: string | null;
    entityId: string;
    entityType: string;
    createdAt: string;
  } | null;
  stamp?: {
    id: string;
    eventName: string;
    eventDate: string;
    location?: string | null;
    imageUrl?: string | null;
    venueId?: string | null;
    venue?: {
      id: string;
      name: string;
      city: string;
    } | null;
  } | null;
  poll?: Poll | null;
}

export interface PostComment {
  id: string;
  postId: string;
  authorId: string;
  content: string;
  parentId?: string | null;
  likesCount: number;
  isLikedByMe?: boolean;
  /** Which of the six reactions the viewer gave; absent from older APIs. */
  myReaction?: ReactionType | null;
  createdAt: string;
  updatedAt?: string;
  author: {
    id: string;
    name: string;
    username?: string | null;
    imgId?: string | null;
    roleType: string[];
  };
  replies?: PostComment[];
}

/** Where a post is, never more precise than the city (api#646). */
export interface PostLocation {
  city: string | null;
  province: string | null;
  country: string | null;
}

export interface CreatePostPayload {
  /** For a video with no linked venue or event (api#646). */
  location?: { city: string; province?: string; country: string };
  type: PostType;
  content: string;
  mediaUrls?: string[];
  visibility?: PostVisibility;
  venueId?: string | null;
  assetId?: string | null;
  serviceId?: string | null;
  eventId?: string | null;
  reviewId?: string | null;
  stampId?: string | null;
  mediaTags?: Array<{ mediaUrl: string; userId: string; x: number; y: number }>;
  pollOptions?: string[];
}

export interface MentionCandidate {
  id: string;
  name: string;
  username: string | null;
  imgId: string | null;
}
