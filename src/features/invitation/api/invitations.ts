import api from "@/shared/lib/axios";
import type {
  Invitation,
  InvitationAnswer,
  InvitationProblem,
} from "@/features/invitation/types/invitation.types";

/**
 * Guest invitations (app#456, API api#569). Through the Next proxy, so a
 * signed-in guest's session goes along: answering then claims the
 * invitation for their account.
 */

export async function fetchInvitation(token: string): Promise<Invitation> {
  const resp = await api.get(`/invitations/${encodeURIComponent(token)}`);
  return resp.data?.data;
}

export async function respondToInvitation(
  token: string,
  status: InvitationAnswer,
): Promise<Invitation> {
  const resp = await api.patch(
    `/invitations/${encodeURIComponent(token)}/respond`,
    { status },
  );
  return resp.data?.data;
}

/**
 * What an error means for the page: a link that doesn't work (404, one
 * answer for wrong, replaced or removed links), an event that started or
 * was cancelled (409), or anything else.
 */
export function invitationProblem(error: unknown): InvitationProblem {
  const status = (error as { response?: { status?: number } })?.response
    ?.status;
  if (status === 404) return "not_found";
  if (status === 409) return "closed";
  return "unknown";
}
