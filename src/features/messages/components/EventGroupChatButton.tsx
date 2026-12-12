"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Mic } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { getConversations, getEventChat } from "../api/messages";
import { openConversationWindow } from "../store/useChatWindowsStore";

/**
 * "Open group chat" for an event (api#645). Shows only to someone who is in
 * it: the API answers "not found" to everyone else, and when no guest has
 * joined yet.
 */
export function EventGroupChatButton({ bookingId }: { bookingId: string }) {
  const userId = useAuthStore((s) => s.user?.id as string | undefined);
  const queryClient = useQueryClient();
  const [opening, setOpening] = useState(false);
  const { data: chat } = useQuery({
    queryKey: ["event-chat", bookingId, userId],
    queryFn: () => getEventChat(bookingId),
    enabled: !!userId,
    retry: false,
  });
  if (!chat) return null;

  const open = async () => {
    setOpening(true);
    try {
      const all = await queryClient.fetchQuery({
        queryKey: ["conversations", userId],
        queryFn: getConversations,
        staleTime: 0,
      });
      const conversation = all.find((c) => c.id === chat.conversationId);
      if (conversation) openConversationWindow(conversation);
      else toast.error("This group chat isn't available any more.");
    } catch {
      toast.error("Couldn't open the group chat. Try again.");
    } finally {
      setOpening(false);
    }
  };

  return (
    <section className="glass-panel mt-6 rounded-3xl p-4 sm:p-6 print:hidden">
      <h2 className="font-display text-lg font-bold text-white">Group chat</h2>
      <p className="mt-1 text-sm text-white/60">
        Talk with the others going, by voice. It closes when the event ends.
      </p>
      <button
        type="button"
        onClick={open}
        disabled={opening}
        className="mt-4 flex h-11 w-full cursor-pointer items-center justify-center gap-2 rounded-full bg-accent text-sm font-extrabold text-black disabled:opacity-50"
      >
        <Mic className="h-4 w-4" />
        Open group chat
      </button>
    </section>
  );
}
