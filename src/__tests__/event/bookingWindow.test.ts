import { describe, it, expect } from "vitest";
import {
  bookingOpening,
  bookingOpeningNotice,
  bookingWindowProblem,
  fromDateTimeLocal,
  toDateTimeLocal,
} from "@/features/event/utils/bookingWindow";
import { PATH_PERKS, PERK_META } from "@/features/gamification/data/passportData";

/**
 * A package's booking windows on the web (app#538, api#675): the same rule as
 * the API and the mobile app (mobile#646). Display only; the API decides.
 */

const PRIORITY = "2027-06-01T10:00:00.000Z";
const PUBLIC = "2027-06-08T10:00:00.000Z";
const both = { priorityOpenAt: PRIORITY, publicOpenAt: PUBLIC };
const at = (iso: string, minutes = 0) =>
  new Date(new Date(iso).getTime() + minutes * 60_000);

describe("bookingOpening mirrors the API rule", () => {
  it("no window: open to everyone, verified or not", () => {
    const none = { priorityOpenAt: null, publicOpenAt: null };
    expect(bookingOpening(none, false, at(PRIORITY))).toEqual({
      open: true,
      earlyAccess: false,
    });
    expect(bookingOpening({}, true, at(PRIORITY)).open).toBe(true);
  });

  it("public date only: closed before it, open from it exactly", () => {
    const publicOnly = { publicOpenAt: PUBLIC };
    expect(bookingOpening(publicOnly, true, at(PUBLIC, -1))).toEqual({
      open: false,
      opensAt: new Date(PUBLIC),
      verifiedCanBookNow: false,
    });
    expect(bookingOpening(publicOnly, false, at(PUBLIC)).open).toBe(true);
  });

  it("before the priority date: closed for both, each from their own date", () => {
    const before = at(PRIORITY, -60);
    expect(bookingOpening(both, true, before)).toMatchObject({
      open: false,
      opensAt: new Date(PRIORITY),
    });
    expect(bookingOpening(both, false, before)).toMatchObject({
      open: false,
      opensAt: new Date(PUBLIC),
      verifiedCanBookNow: false,
    });
  });

  it("exactly at the priority date: a verified Citizen can book, others wait", () => {
    expect(bookingOpening(both, true, at(PRIORITY))).toEqual({
      open: true,
      earlyAccess: true,
    });
    expect(bookingOpening(both, false, at(PRIORITY))).toEqual({
      open: false,
      opensAt: new Date(PUBLIC),
      verifiedCanBookNow: true,
    });
  });

  it("exactly at the public date, and after: open to everyone", () => {
    expect(bookingOpening(both, false, at(PUBLIC))).toEqual({
      open: true,
      earlyAccess: false,
    });
    expect(bookingOpening(both, true, at(PUBLIC, 60)).open).toBe(true);
  });
});

describe("bookingOpeningNotice (same words as mobile)", () => {
  const notice = (verified: boolean, now: Date) =>
    bookingOpeningNotice(both, bookingOpening(both, verified, now), "en-US");

  it("says nothing when there's no window or it has opened for everyone", () => {
    const none = {};
    expect(
      bookingOpeningNotice(none, bookingOpening(none, false, at(PRIORITY))),
    ).toBeNull();
    expect(notice(false, at(PUBLIC, 1))).toBeNull();
  });

  it("before the priority date, an unverified Citizen sees both dates", () => {
    expect(notice(false, at(PRIORITY, -1))).toMatch(
      /^Booking opens on .+\. Citizens with a verified ID can book from .+\.$/,
    );
  });

  it("before the priority date, a verified Citizen sees their own date", () => {
    expect(notice(true, at(PRIORITY, -1))).toMatch(/^Booking opens for you on /);
  });

  it("in the priority window: verified can book now, unverified is told who can", () => {
    expect(notice(true, at(PRIORITY, 1))).toMatch(
      /^Your ID is verified, so you can book now\./,
    );
    expect(notice(false, at(PRIORITY, 1))).toMatch(
      /^Citizens with a verified ID can book now\./,
    );
  });
});

describe("bookingWindowProblem (the API's save rule)", () => {
  it("accepts no dates, a public date alone, or a later public date", () => {
    expect(bookingWindowProblem({})).toBeNull();
    expect(bookingWindowProblem({ publicOpenAt: PUBLIC })).toBeNull();
    expect(bookingWindowProblem(both)).toBeNull();
  });

  it("refuses a priority date without a later public date", () => {
    expect(bookingWindowProblem({ priorityOpenAt: PRIORITY })).toMatch(
      /needs a public opening date/,
    );
    expect(
      bookingWindowProblem({ priorityOpenAt: PUBLIC, publicOpenAt: PUBLIC }),
    ).toMatch(/must be after/);
  });
});

describe("datetime-local conversion", () => {
  it("round-trips through the viewer's time zone to the same UTC instant", () => {
    expect(fromDateTimeLocal(toDateTimeLocal(PRIORITY))).toBe(PRIORITY);
  });

  it("treats an empty field as no date", () => {
    expect(fromDateTimeLocal("")).toBeNull();
    expect(toDateTimeLocal(null)).toBe("");
  });
});

describe("retired Passport perks", () => {
  it("no longer lists Early Bird or Priority Access", () => {
    const userPerks = PATH_PERKS.user.map((p) => p.perk);
    expect(userPerks).not.toContain("early_bird");
    expect(userPerks).not.toContain("priority_access");
    expect(PERK_META.early_bird).toBeUndefined();
    expect(PERK_META.priority_access).toBeUndefined();
  });
});
