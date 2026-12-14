export interface ConversationParticipant {
  id: string;
  name: string;
  imgId: string | null;
  /** The person's platform roles, for the role badges in chat. */
  roleType?: string[];
  /** Set once an admin approved their ID — the Verified badge. */
  identityVerifiedAt?: string | null;
}

/**
 * Someone eligible to start a conversation with, add to a group, or forward
 * a message/post to — the shape every "send to" picker in this feature needs.
 * Same shape as `ConversationParticipant`, named separately because the two
 * meanings (an existing conversation's participant vs. a followed user who
 * could become one) are conceptually distinct even though the data lines up.
 * Was independently redeclared in four components with drifting `imgId`
 * optionality; this is the one place it should be defined now.
 */
export type Candidate = ConversationParticipant;

export type ConversationStatus = "pending" | "accepted";

export interface Conversation {
  id: string;
  isGroup: boolean;
  /** 1:1 only — null for a group. */
  otherUser: ConversationParticipant | null;
  /** Group only — explicit name, or a comma-joined member list when unnamed. */
  name?: string;
  /** Group only — the other members (excludes the current user). */
  participants?: ConversationParticipant[];
  /** Set on an event's group chat (api#645). */
  bookingId?: string | null;
  /** People send recordings here instead of typing (api#657). */
  voiceOnly?: boolean;
  /** Set while voice messages in this private chat are paid for (api#658). */
  voice?: VoiceState;
  /** Group only — only the creator can remove other members. */
  creatorId?: string;
  /** Group only — a CloudFront URL, null shows the generic group icon. */
  imgId?: string | null;
  contextType: string | null;
  contextLabel: string | null;
  lastMessageAt: string | null;
  createdAt: string;
  unreadCount: number;
  status: ConversationStatus;
  /** Only meaningful while `status` is "pending" — true when this user is
   * the one being asked (someone else sent the request), false when this
   * user is the one waiting (they sent it). */
  isIncomingRequest: boolean;
  /** Null when the conversation exists but nobody has sent a message yet
   * (e.g. it was created just from the relationship, or on a stale request). */
  lastMessage: {
    content: string;
    isMine: boolean;
    /** It carried a post / files: "Sent a post" when content is empty.
     * Optional: an older API doesn't send them. */
    hasSharedPost?: boolean;
    hasAttachments?: boolean;
    /** The attachment is a voice message. */
    isVoice?: boolean;
  } | null;
  /** Personal, not shared — muting/pinning is per-viewer. */
  isMuted: boolean;
  isPinned: boolean;
  pinnedAt: string | null;
  /** Shared Inbox (CONTEXT.md): a thread that belongs to a Venue or Event
   * rather than to two people. `otherUser` is the guest for the team and
   * null for the guest, who sees the Venue or Event instead. */
  isInbox?: boolean;
  inbox?: SharedInbox;
  viewerRole?: "guest" | "team";
}

/** Who pays for a private chat between citizens, and whether you can send. */
export interface VoiceState {
  charged: true;
  payerIsMe: boolean;
  /** Messages left, told to the person paying only. */
  remaining: number | null;
  stopped: boolean;
  canSend: boolean;
  canTakeOver: boolean;
  reason: "VOICE_EMPTY" | "VOICE_PAYER_STOPPED" | "VOICE_WAIT_FOR_PAYER" | null;
}

export interface SharedInbox {
  type: "venue" | "event";
  id: string;
  name: string;
  /** Who the Venue or Event is talking to: a guest, or one of the Event's
   * Suppliers. */
  with?: "guest" | "supplier";
}

/** Someone an Event's team can message as one of its Suppliers. */
export interface EventSupplier {
  user: { id: string; name: string | null; imgId: string | null };
  supplies: {
    kind: "venue" | "service" | "asset";
    name: string;
    via: "booked" | "bid";
  }[];
}

export interface SharedPostPreview {
  id: string;
  type: string;
  content: string;
  mediaUrls: string[];
  author: ConversationParticipant;
}

export interface ReplyToPreview {
  id: string;
  senderId: string;
  content: string;
  attachmentUrls: string[];
}

export interface MessageReactionEntry {
  userId: string;
  emoji: string;
}

export type MessageType = "text" | "system";

export interface Message {
  id: string;
  conversationId: string;
  senderId: string;
  content: string;
  readAt: string | null;
  createdAt: string;
  sharedPost?: SharedPostPreview | null;
  attachmentUrls?: string[];
  replyTo?: ReplyToPreview | null;
  isForwarded?: boolean;
  reactions?: MessageReactionEntry[];
  /** "system" is a group-membership notice ("X left the group") — rendered
   * as a centered notice instead of a bubble, see ChatPanel. */
  type?: MessageType;
  /** Set on edit — null/undefined means never edited. */
  editedAt?: string | null;
  /** Shared across the whole thread — set means this is the conversation's
   * one pinned message right now, not a per-viewer preference. */
  pinnedAt?: string | null;
  /** Who wrote it. In a Shared Inbox thread several people answer on
   * one side, so a reply shows its real author. */
  sender?: ConversationParticipant;
}

export interface Presence {
  online: boolean;
  lastActiveAt: string | null;
}

export interface ReadReceipt {
  userId: string;
  lastReadAt: string;
}

export interface StartConversationInput {
  otherUserId: string;
  contextType?: string;
  contextId?: string;
  contextLabel?: string;
}
