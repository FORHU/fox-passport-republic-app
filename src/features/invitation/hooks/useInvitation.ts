import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  fetchInvitation,
  respondToInvitation,
} from "@/features/invitation/api/invitations";
import type { InvitationAnswer } from "@/features/invitation/types/invitation.types";

export const invitationKey = (token: string) => ["invitation", token];

/** The invitation behind a link. A dead link isn't retried. */
export function useInvitation(token: string) {
  return useQuery({
    queryKey: invitationKey(token),
    queryFn: () => fetchInvitation(token),
    retry: false,
    staleTime: 0,
  });
}

/**
 * Answers by link. Signed in, the API also claims the invitation for the
 * account; the answer it returns replaces the cached invitation.
 */
export function useRespondToInvitation(token: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (status: InvitationAnswer) =>
      respondToInvitation(token, status),
    onSuccess: (invitation) =>
      qc.setQueryData(invitationKey(token), invitation),
  });
}
