/**
 * Everything our own code can keep in the visitor's browser, for the cookie
 * page. `writtenBy` is checked by a test: code that starts storing something
 * has to be listed here (app#648).
 */
export interface StoredItem {
  name: string;
  where: "Local storage" | "Session storage";
  purpose: string;
  writtenBy: string[];
}

export const STORAGE: StoredItem[] = [
  {
    name: "fox_user",
    where: "Local storage",
    purpose:
      "Your profile details for display, so the site shows who is signed in. It is not your session and cannot sign you in. Removed when you sign out.",
    writtenBy: ["src/shared/auth/useAuthStore.ts"],
  },
  {
    name: "fox_favorites:<account>",
    where: "Local storage",
    purpose:
      "A copy of your wishlist, so hearts show at once. Removed when you sign out.",
    writtenBy: ["src/shared/hooks/useFavorites.ts"],
  },
  {
    name: "fp_pending_verification_email",
    where: "Local storage",
    purpose:
      "The email address you are confirming, so you can finish after a reload. Removed when that is done.",
    writtenBy: ["src/shared/auth/useAuthStore.ts"],
  },
  {
    name: "fp_new_user",
    where: "Local storage",
    purpose:
      "Sends you to onboarding once after you create an account, then is removed.",
    writtenBy: [
      "src/app/auth/facebook/callback/page.tsx",
      "src/app/auth/google/callback/page.tsx",
      "src/features/auth/components/MobileAuthPage.tsx",
      "src/features/auth/components/VerifyEmailForm.tsx",
      "src/features/auth/hooks/useAuth.ts",
    ],
  },
  {
    name: "fp-event-builder:<account>",
    where: "Local storage",
    purpose: "Saves your unfinished event draft on this device.",
    writtenBy: ["src/features/event/store/useEventBuilderStore.ts"],
  },
  {
    name: "fpr-local-replies",
    where: "Local storage",
    purpose: "Replies you wrote to venue reviews on this device.",
    writtenBy: ["src/features/venue/components/detail/VenueExtras.tsx"],
  },
  {
    name: "fp-theme, map-theme, fox_display_currency, feed-video-volume",
    where: "Local storage",
    purpose:
      "Your choices: light or dark, map style, currency, and sound on feed videos.",
    writtenBy: [
      "src/shared/store/useThemeStore.ts",
      "src/shared/store/useMapThemeStore.ts",
      "src/shared/providers/CurrencyProvider.tsx",
      "src/features/republic/store/useFeedVideoSound.ts",
    ],
  },
  {
    name: "fp-welcome-seen, fp-tour-seen:<account>:<tour>, getting-started-dismissed, foxpassport:discovery-hint-dismissed:<account>",
    where: "Local storage",
    purpose: "Remembers the guides and tips you have seen or closed.",
    writtenBy: [
      "src/features/onboarding/components/WelcomeGuide.tsx",
      "src/shared/components/ui/ProductTour.tsx",
      "src/app/creator-dashboard/_components/RoleGettingStarted.tsx",
      "src/app/creator-dashboard/_components/HostDashboardClient.tsx",
    ],
  },
  {
    name: "foxpassport-checkout, foxpassport-item-booking, foxpassport-unsaved-guests",
    where: "Session storage",
    purpose:
      "Keeps your booking in progress if you reload, including the names, emails and phone numbers of guests you typed in. Cleared when you close the tab or change account.",
    writtenBy: [
      "src/shared/store/useCheckoutStore.ts",
      "src/features/booking/store/useItemBookingStore.ts",
      "src/features/booking/store/useUnsavedGuestsStore.ts",
    ],
  },
  {
    name: "foxpassport_draft_investment_wizard",
    where: "Session storage",
    purpose:
      "Your unfinished investment form. Cleared when you close the tab or change account.",
    writtenBy: ["src/features/investment/components/CreateInvestmentWizard.tsx"],
  },
  {
    name: "HTML5_QRCODE_DATA",
    where: "Local storage",
    purpose:
      "Used only on the check-in scanner: whether you allowed the camera, and which one you used last. Written by the scanner library.",
    writtenBy: ["src/app/creator-dashboard/_components/scanner/useQRScanner.ts"],
  },
  {
    name: "fox_return_to, fox_pending_favorite",
    where: "Session storage",
    purpose:
      "The page to return to, or the heart you tapped, when you are asked to sign in first. Removed once used.",
    writtenBy: [
      "src/shared/auth/returnTo.ts",
      "src/shared/auth/pendingFavorite.ts",
    ],
  },
];
