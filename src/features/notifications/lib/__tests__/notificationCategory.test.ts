import { describe, it, expect } from "vitest";
import {
  NOTIFICATION_TABS,
  categoryOfType,
  inTab,
  type NotificationCategory,
} from "../notificationCategory";

/** app#492: the notifications in tabs by kind (the same as mobile#587). */
describe("categoryOfType", () => {
  const cases: Record<string, NotificationCategory> = {
    // Invitations
    BOOKING_INVITATION: "invitations",
    BOOKING_INVITATION_ACCEPTED: "invitations",
    BOOKING_INVITATION_DECLINED: "invitations",
    PACKAGE_INVITE: "invitations",
    PACKAGE_INVITE_REMINDER: "invitations",
    venue_affiliation_invited: "invitations",
    // Bookings
    BOOKING_CONFIRMED: "bookings",
    BOOKING_CHECKED_IN: "bookings",
    BOOKING_CANCELLED: "bookings",
    booking_edit_approved: "bookings",
    EVENT_RESCHEDULED: "bookings",
    event_cancelled: "bookings",
    PUBLIC_EVENT_AGREED: "bookings",
    PUBLIC_EVENT_REMOVED: "bookings",
    MATCH_ACCEPTED: "bookings",
    PACKAGE_APPLICATION: "bookings",
    SUPPLIER_DECLINED: "bookings",
    waitlist_spot_available: "bookings",
    reschedule: "bookings",
    // Payments
    PAYMENT_REMINDER: "payments",
    PAYOUT: "payments",
    PUBLIC_EVENT_PAY_LAPSED: "payments",
    investment_accepted: "payments",
    funding_request_answered: "payments",
    sponsorship_cancelled: "payments",
    // Messages
    message_request: "messages",
    message_request_accepted: "messages",
    "message:mention": "messages",
    // Social
    "feed:like": "social",
    "feed:comment": "social",
    new_follower: "social",
    follow_request: "social",
    // Account
    role_request_approved: "account",
    identity_verification_rejected: "account",
    submission_approved: "account",
    venue_affiliation_approved: "account",
    system: "account",
  };

  it.each(Object.entries(cases))("%s is under %s", (type, expected) => {
    expect(categoryOfType(type)).toBe(expected);
  });

  it("is case-blind, and a type nobody knows still lands somewhere", () => {
    expect(categoryOfType("booking_confirmed")).toBe("bookings");
    expect(categoryOfType("something_new")).toBe("account");
    expect(categoryOfType("")).toBe("account");
  });

  it("the All tab shows every category, and a tab only its own", () => {
    for (const c of Object.values(cases)) {
      expect(inTab("all", c)).toBe(true);
    }
    expect(inTab("payments", "payments")).toBe(true);
    expect(inTab("payments", "bookings")).toBe(false);
    expect(NOTIFICATION_TABS[0]).toBe("all");
  });
});
