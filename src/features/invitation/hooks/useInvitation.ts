import { useEffect, useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  closedAddress,
  fetchInvitation,
  respondToInvitation,
} from "@/features/invitation/api/invitations";
import type { InvitationAnswer } from "@/features/invitation/types/invitation.types";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { pollWhileVisible } from "@/shared/lib/realtime";

export const invitationKey = (token: string) => ["invitation", token];

/**
 * The invitation behind a link. A dead link isn't retried.
 *
 * What it says depends on who is signed in, and a private Place's address
 * stops being sent at some point (api#840). So it is read again when an account
 * signs in, when the page is looked at again, and while an address is on
 * screen or the host was asked to approve the account, also when a started
 * event's 409 says so. Offline it asks anyway:
 * failing is how the page knows the address can't be confirmed any more.
 * `QueryProvider` drops it when the account changes or signs out.
 */
export function useInvitation(token: string) {
  const qc = useQueryClient();
  const userId = useAuthStore((s) => s.user?.id);
  const asked = useRef(userId);
  useEffect(() => {
    if (asked.current === userId) return;
    asked.current = userId;
    void qc.invalidateQueries({ queryKey: invitationKey(token) });
  }, [qc, token, userId]);

  return useQuery({
    queryKey: invitationKey(token),
    queryFn: () => fetchInvitation(token),
    retry: false,
    networkMode: "always",
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: (query) => {
      const now = query.state.data ?? closedAddress(query.state.error);
      return now?.address || now?.accountLink === "pending"
        ? pollWhileVisible()
        : false;
    },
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

/**
 * Links an invitation already accepted to the signed-in account (api#840). The
 * API takes it as the same yes again, so the guest isn't asked twice. The page
 * is read again afterwards: once the event is on, the invitation itself stays
 * closed and only its address changes.
 */
export function useLinkInvitation(token: string) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: () => respondToInvitation(token, "accepted"),
    onSettled: () => qc.invalidateQueries({ queryKey: invitationKey(token) }),
  });
}
