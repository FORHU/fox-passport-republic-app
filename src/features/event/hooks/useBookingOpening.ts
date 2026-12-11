"use client";

import { useEffect, useState } from "react";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import {
  bookingOpening,
  bookingOpeningNotice,
  type BookingWindow,
} from "@/features/event/utils/bookingWindow";

/**
 * When a package opens for booking for the signed-in viewer (api#675,
 * app#538): the notice to show and whether Reserve is held back. Verified
 * means `identityVerifiedAt` only, never email verification, perks or roles.
 *
 * Display only: the API decides every booking, and the booking page shows its
 * refusal if this is stale. Worked out after mount, so the server's clock and
 * locale never disagree with the browser's.
 */
export function useBookingOpening(window: BookingWindow | null | undefined): {
  notice: string | null;
  notOpenYet: boolean;
} {
  const verified = useAuthStore((s) => Boolean(s.user?.identityVerifiedAt));
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => setNow(new Date()), []);
  if (!now || !window) return { notice: null, notOpenYet: false };
  const opening = bookingOpening(window, verified, now);
  return {
    notice: bookingOpeningNotice(window, opening),
    notOpenYet: !opening.open,
  };
}
