"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { ACCOUNT_SETUP_PATH } from "@/features/auth/api/accountSetup";

/**
 * Keeps an account that still lacks a username (any sign-up, api#817), or a
 * Google account without a password (api#419), on /account-setup: from any
 * other page it is sent there. The sign-in
 * callbacks under /auth/ are left to finish, since they route on their own.
 */
export default function CredentialSetupGate() {
  const pathname = usePathname();
  const router = useRouter();
  const mustSetUp = useAuthStore(
    (s) => s.isAuthenticated && !!s.user?.needsCredentialSetup,
  );

  useEffect(() => {
    if (!mustSetUp || !pathname) return;
    if (pathname === ACCOUNT_SETUP_PATH || pathname.startsWith("/auth/")) {
      return;
    }
    router.replace(ACCOUNT_SETUP_PATH);
  }, [mustSetUp, pathname, router]);

  return null;
}
