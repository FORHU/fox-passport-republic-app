import { useAuthStore } from "@/shared/auth/useAuthStore";
import type { User } from "@/shared/auth/types";
import { hasPermission } from "@/shared/lib/permissions";

/** The roles that may post on Republic (api#644). */
const POSTING_ROLES = ["venueFoxer", "providerFoxer", "eventFoxer", "investor"];

/** Only Foxers, and admins, write posts and reposts. The API decides. */
export function canPostOnRepublic(user: User): boolean {
  return (
    hasPermission(user, "feed:post-for-anyone") ||
    (user.roleType ?? []).some((role) => POSTING_ROLES.includes(role))
  );
}

/**
 * Whether to offer posting and reposting. Signed out, they are still offered:
 * they lead to sign-in, and who may post is known only after it.
 */
export function useCanPost(): boolean {
  const user = useAuthStore((s) => s.user);
  return !user || canPostOnRepublic(user);
}
