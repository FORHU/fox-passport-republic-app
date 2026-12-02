import type { User } from "@/shared/auth/types";

/** The Provider specialty that makes someone an Event Coordinator (api#527). */
export const EVENT_COORDINATOR_SPECIALTY = "event_coordinators";

/**
 * Whether this person is an Event Coordinator: a Provider Foxer with the
 * `event_coordinators` specialty (api#527). The API sends `isEventCoordinator`
 * on /profile. Until it has loaded, the legacy `organizer` role answers, which
 * every Coordinator migrated before the change still holds.
 */
export function isEventCoordinator(
  user: Pick<User, "isEventCoordinator" | "roleType"> | null | undefined,
): boolean {
  if (!user) return false;
  return user.isEventCoordinator ?? (user.roleType ?? []).includes("organizer");
}
