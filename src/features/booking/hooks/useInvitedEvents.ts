import {
  useInfiniteQuery,
  useMutation,
  useQueryClient,
} from "@tanstack/react-query";
import {
  answerInvitation,
  fetchInvitedEvents,
} from "@/features/booking/api/invitedEvents";
import type { InvitedWhen } from "@/features/booking/types/invitedEvent";
import { pollWhileVisible } from "@/shared/lib/realtime";

/** Under `user-bookings`, so a booking change anywhere reads it again. */
export function useInvitedEvents(
  userId: string | undefined,
  when: InvitedWhen,
  enabled = true,
) {
  return useInfiniteQuery({
    queryKey: ["user-bookings", "invited", userId, when],
    queryFn: ({ pageParam }) => fetchInvitedEvents(when, pageParam),
    initialPageParam: 1,
    getNextPageParam: (last) =>
      last.page < last.totalPages ? last.page + 1 : undefined,
    enabled: enabled && Boolean(userId),
    refetchInterval: pollWhileVisible,
  });
}

/** Refreshes after a refusal too: the event started, or the guest was removed. */
export function useAnswerInvitation() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({
      attendeeId,
      status,
    }: {
      attendeeId: string;
      status: "accepted" | "declined";
    }) => answerInvitation(attendeeId, status),
    onSettled: () => qc.invalidateQueries({ queryKey: ["user-bookings"] }),
  });
}
