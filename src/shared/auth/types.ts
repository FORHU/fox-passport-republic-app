import type { Permission } from "@/shared/constants/permissions";

// Authentication related types

/** Mirrors the API's `SystemRole` Prisma enum — there is no `super_admin` tier. */
export type SystemRole = "user" | "admin_secretary" | "admin";

/** Mirrors the API's `RoleType` Prisma enum. */
export type RoleType =
  "venueFoxer" | "eventFoxer" | "providerFoxer" | "investor" | "organizer";

export interface User {
  id: string;
  userId?: string;
  email: string;
  username: string;
  name: string;
  systemRole: SystemRole;
  roleType?: RoleType[];
  // Server-derived, carried on login, refresh, the Google exchange and
  // /profile. `hasPermission()` is the only thing that reads this.
  permissions?: readonly Permission[];
  isEventFoxer?: boolean;
  /**
   * A Provider with the event_coordinators specialty (api#527), from
   * /profile. Read through isEventCoordinator(), which falls back to the
   * legacy organizer role until it arrives.
   */
  isEventCoordinator?: boolean;
  mobileNumber?: string;
  isEmailVerified?: boolean;
  identityVerifiedAt?: string | null;
  imgId?: string; // profile image URL (CloudFront)
  country?: string;
  state?: string;
  city?: string;
  /** Barangay in the Philippines; district elsewhere. Optional. */
  district?: string;
  // Display-only — see src/shared/lib/currency.ts. Never affects what a
  // booking actually charges, only how amounts are shown to this user.
  preferredCurrency?: string;
  /** Whether email and password sign-in works for this account (/profile). */
  hasPassword?: boolean;
  /**
   * An account still without a username (api#817), or a Google one still
   * without a password (api#419): it goes to /account-setup before anything
   * else. Sent by /profile.
   */
  needsCredentialSetup?: boolean;
  /** Whether account setup asks for a password too (/profile, api#817). */
  needsPasswordSetup?: boolean;
  /**
   * The parts of `name`, asked separately at sign-up (api#817). Missing on
   * accounts made before, and on Google and Facebook ones.
   */
  firstName?: string | null;
  middleName?: string | null;
  lastName?: string | null;
}

export interface LoginResponse {
  accessToken: string;
  refreshToken: string;
  user: User;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}
