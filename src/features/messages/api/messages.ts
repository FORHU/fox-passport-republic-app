import api from "@/shared/lib/axios";
import {
  Conversation,
  EventSupplier,
  Message,
  MessageReactionEntry,
  Presence,
  ReadReceipt,
  StartConversationInput,
} from "../types";
import { checkUploadFile, type UploadPurpose } from "@/shared/lib/uploadRules";

export const getConversations = async (): Promise<Conversation[]> => {
  const res = await api.get("/conversations");
  return res.data.data ?? [];
};

export const startConversation = async (
  input: StartConversationInput,
): Promise<{ id: string }> => {
  const res = await api.post("/conversations", input);
  return res.data.data;
};

/**
 * Open (or reopen) a Shared Inbox thread with a Venue or Event. `guestId` only
 * when an Event's team writes first to one of its attendees.
 */
export const startInboxConversation = async (input: {
  venueId?: string;
  eventId?: string;
  guestId?: string;
}): Promise<Conversation> => {
  const res = await api.post("/conversations/inbox", input);
  return res.data.data;
};

/** An Event's Suppliers, for its Owner and Organizers to message. */
export const fetchEventSuppliers = async (
  eventId: string,
): Promise<EventSupplier[]> => {
  const res = await api.get("/conversations/inbox/suppliers", {
    params: { eventId },
  });
  return res.data.data ?? [];
};

export const acceptConversationRequest = async (
  conversationId: string,
): Promise<{ status: "accepted" }> => {
  const res = await api.post(`/conversations/${conversationId}/accept`);
  return res.data.data;
};

export const declineConversationRequest = async (
  conversationId: string,
): Promise<{ status: "declined" }> => {
  const res = await api.post(`/conversations/${conversationId}/decline`);
  return res.data.data;
};

export const getMessages = async (
  conversationId: string,
): Promise<Message[]> => {
  const res = await api.get(`/conversations/${conversationId}/messages`);
  return res.data.data ?? [];
};

export const sendMessage = async (
  conversationId: string,
  content: string,
  sharedPostId?: string,
  attachmentUrls?: string[],
  replyToId?: string,
  isForwarded?: boolean,
): Promise<Message> => {
  const res = await api.post(`/conversations/${conversationId}/messages`, {
    content,
    sharedPostId,
    attachmentUrls,
    replyToId,
    isForwarded,
  });
  return res.data.data;
};

// Reuses the same direct-upload endpoint ComposePostBox uses for post
// photos — one file, returns its public URL.
export const uploadMessageAttachment = async (
  file: File,
  signal?: AbortSignal,
  purpose: UploadPurpose = "media",
): Promise<string> => {
  const problem = checkUploadFile(file, purpose);
  if (problem) throw new Error(problem);
  const formData = new FormData();
  formData.append("file", file);
  const res = await api.post("/files/upload-direct", formData, {
    headers: { "Content-Type": "multipart/form-data" },
    signal,
  });
  return res.data.file?.url || res.data.url;
};

/** A recording into an event's group chat; the API converts it (api#645). */
export const sendVoiceMessage = async (
  conversationId: string,
  clip: Blob,
): Promise<Message> => {
  const formData = new FormData();
  formData.append("file", clip, "voice");
  const res = await api.post(
    `/conversations/${conversationId}/voice`,
    formData,
    {
      headers: {
        "Content-Type": "multipart/form-data",
        // A request sent again is not charged again (api#658).
        "Idempotency-Key": crypto.randomUUID(),
      },
    },
  );
  return res.data.data;
};

/** The event's group chat, or null for someone who isn't in it. */
export const getEventChat = async (
  bookingId: string,
): Promise<{ conversationId: string } | null> => {
  try {
    const res = await api.get(`/bookings/${bookingId}/chat`);
    return res.data.data;
  } catch (e) {
    if ((e as { response?: { status?: number } }).response?.status === 404) {
      return null;
    }
    throw e;
  }
};

export const deleteConversation = async (
  conversationId: string,
): Promise<void> => {
  await api.delete(`/conversations/${conversationId}`);
};

export const deleteMessage = async (
  conversationId: string,
  messageId: string,
): Promise<void> => {
  await api.delete(`/conversations/${conversationId}/messages/${messageId}`);
};

export const markMessagesRead = async (
  conversationId: string,
): Promise<void> => {
  await api.patch(`/conversations/${conversationId}/read`);
};

export const reactToMessage = async (
  conversationId: string,
  messageId: string,
  emoji: string | null,
): Promise<{ reactions: MessageReactionEntry[] }> => {
  const res = await api.post(
    `/conversations/${conversationId}/messages/${messageId}/reaction`,
    { emoji },
  );
  return res.data.data;
};

export const getUserPresence = async (userId: string): Promise<Presence> => {
  const res = await api.get(`/users/${userId}/presence`);
  return res.data.data;
};

export const createGroupConversation = async (
  participantIds: string[],
  name?: string,
): Promise<Conversation> => {
  const res = await api.post("/conversations/group", { participantIds, name });
  return res.data.data;
};

export const addGroupParticipants = async (
  conversationId: string,
  userIds: string[],
): Promise<Conversation> => {
  const res = await api.post(`/conversations/${conversationId}/participants`, {
    userIds,
  });
  return res.data.data;
};

export const leaveGroupConversation = async (
  conversationId: string,
): Promise<void> => {
  await api.delete(`/conversations/${conversationId}/participants/me`);
};

export const removeGroupMember = async (
  conversationId: string,
  userId: string,
): Promise<void> => {
  await api.delete(`/conversations/${conversationId}/participants/${userId}`);
};

export const renameGroupConversation = async (
  conversationId: string,
  name: string | null,
): Promise<Conversation> => {
  const res = await api.patch(`/conversations/${conversationId}/name`, {
    name,
  });
  return res.data.data;
};

export const setGroupPhoto = async (
  conversationId: string,
  imgId: string | null,
): Promise<Conversation> => {
  const res = await api.patch(`/conversations/${conversationId}/photo`, {
    imgId,
  });
  return res.data.data;
};

export const editMessage = async (
  conversationId: string,
  messageId: string,
  content: string,
): Promise<Message> => {
  const res = await api.patch(
    `/conversations/${conversationId}/messages/${messageId}`,
    { content },
  );
  return res.data.data;
};

export const getReadReceipts = async (
  conversationId: string,
): Promise<ReadReceipt[]> => {
  const res = await api.get(`/conversations/${conversationId}/read-receipts`);
  return res.data.data ?? [];
};

export const setConversationMuted = async (
  conversationId: string,
  muted: boolean,
): Promise<Conversation> => {
  const res = await api.patch(`/conversations/${conversationId}/mute`, {
    muted,
  });
  return res.data.data;
};

export const setConversationPinned = async (
  conversationId: string,
  pinned: boolean,
): Promise<Conversation> => {
  const res = await api.patch(`/conversations/${conversationId}/pin`, {
    pinned,
  });
  return res.data.data;
};

export const setPinnedMessage = async (
  conversationId: string,
  messageId: string,
  pinned: boolean,
): Promise<Message> => {
  const res = await api.patch(
    `/conversations/${conversationId}/messages/${messageId}/pin`,
    { pinned },
  );
  return res.data.data;
};

export const getPinnedMessage = async (
  conversationId: string,
): Promise<Message | null> => {
  const res = await api.get(`/conversations/${conversationId}/pinned-message`);
  return res.data.data ?? null;
};

export const searchMessages = async (
  conversationId: string,
  query: string,
): Promise<Message[]> => {
  const res = await api.get(
    `/conversations/${conversationId}/messages/search`,
    { params: { q: query } },
  );
  return res.data.data ?? [];
};
