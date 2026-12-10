import type { User } from "@/shared/auth/types";

export const SYNC_SESSION_MESSAGES = {
  reauth: "Your session ended. Sign in again.",
  rateLimit: "Too many requests. Wait a moment and try again.",
  network: "Can't reach the server. Check your connection and try again.",
  temporary: "Couldn't sync right now. Try again in a moment.",
} as const;

interface HttpLikeError {
  code?: string;
  message?: string;
  request?: unknown;
  response?: {
    status?: number;
    data?: {
      code?: string;
    };
  };
}

/**
 * Merges a refreshed profile into the stored user only when it belongs to the
 * same account, matching `fetchProfile` so fields are preserved without letting
 * one account's data leak onto another (BUG-07, app#531).
 */
export function mergeSyncedUser(
  currentUser: User | null,
  freshUser: User,
): User {
  return currentUser && currentUser.id === freshUser.id
    ? { ...currentUser, ...freshUser }
    : freshUser;
}

/**
 * Maps a failed Sync Account request to a user-facing message. Tells the user
 * to sign in again only when the server explicitly says the session ended
 * (`401` / `REAUTH_REQUIRED`), never for transient server or network failures.
 */
export function getSyncSessionErrorMessage(error: unknown): string {
  const err =
    error && typeof error === "object" ? (error as HttpLikeError) : null;
  const status = err?.response?.status;
  const responseCode = err?.response?.data?.code;

  if (status === 401 || responseCode === "REAUTH_REQUIRED") {
    return SYNC_SESSION_MESSAGES.reauth;
  }

  if (status === 429) {
    return SYNC_SESSION_MESSAGES.rateLimit;
  }

  if (err?.response) {
    return SYNC_SESSION_MESSAGES.temporary;
  }

  if (
    err?.code === "ERR_NETWORK" ||
    err?.code === "ECONNABORTED" ||
    err?.request != null ||
    (typeof err?.message === "string" && /network/i.test(err.message))
  ) {
    return SYNC_SESSION_MESSAGES.network;
  }

  return SYNC_SESSION_MESSAGES.temporary;
}
