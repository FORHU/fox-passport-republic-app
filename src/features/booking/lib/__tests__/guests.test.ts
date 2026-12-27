import { describe, it, expect } from "vitest";
import {
  emailsOf,
  guestListState,
  guestsNotIn,
  validateGuest,
} from "../guests";

/** Web parity with mobile#559: the guest list's own rules. */

describe("validateGuest", () => {
  it("needs a first and last name, but not an email", () => {
    expect(validateGuest({ firstName: " ", lastName: "" }, [])).toEqual({
      firstName: "Enter a first name.",
      lastName: "Enter a last name.",
    });
    expect(validateGuest({ firstName: "Ana", lastName: "Cruz" }, [])).toEqual(
      {},
    );
  });

  it("refuses an email that isn't one", () => {
    expect(
      validateGuest({ firstName: "A", lastName: "B", email: "ana@x" }, [])
        .email,
    ).toBe("Enter a valid email, or leave it empty.");
  });

  it("refuses an email already on the list, in any case", () => {
    const taken = emailsOf([
      { firstName: "Ana", lastName: "Cruz", email: "Ana@Example.com" },
    ]);
    expect(
      validateGuest(
        { firstName: "B", lastName: "C", email: " ana@example.COM " },
        taken,
      ).email,
    ).toBe("This email is already on the list.");
  });
});

describe("guestsNotIn", () => {
  it("leaves out the guests already saved, counting repeats", () => {
    const twin = { firstName: "Jo", lastName: "Doe" };
    const ana = { firstName: "Ana", lastName: "Cruz", email: "a@x.io" };
    const saved = [{ id: "1", ...twin }];
    expect(guestsNotIn(saved, [twin, twin, ana])).toEqual([twin, ana]);
  });

  it("matches a saved guest whatever the case or spacing", () => {
    expect(
      guestsNotIn(
        [{ id: "1", firstName: "ana", lastName: "CRUZ", email: "A@X.IO" }],
        [{ firstName: " Ana", lastName: "Cruz ", email: "a@x.io" }],
      ),
    ).toEqual([]);
  });
});

describe("guestListState", () => {
  const booking = {
    userId: "u1",
    guestCount: 3,
    attendees: [{ id: "g1", firstName: "Ana", lastName: "Cruz" }],
    attendeeCount: 1,
    isGuestListLocked: false,
  };

  it("lets the citizen who booked change an open list", () => {
    expect(guestListState(booking, "u1")).toMatchObject({
      isMine: true,
      canEdit: true,
      capacity: 3,
      count: 1,
      room: 2,
    });
  });

  it("keeps everyone else, and a locked list, read-only", () => {
    expect(guestListState(booking, "u2").canEdit).toBe(false);
    expect(guestListState(booking, undefined).canEdit).toBe(false);
    expect(
      guestListState({ ...booking, isGuestListLocked: true }, "u1").canEdit,
    ).toBe(false);
  });

  it("leaves no room for places kept open to the public", () => {
    expect(
      guestListState({ ...booking, publicListing: { openSpots: 2 } }, "u1"),
    ).toMatchObject({ capacity: 1, room: 0 });
  });
});

describe("guestListState: closing the list (mobile#563)", () => {
  const now = new Date("2026-12-02T00:00:00Z");
  const booking = {
    userId: "u1",
    guestCount: 3,
    attendees: [],
    status: "confirmed",
    startAt: "2026-12-10T18:00:00Z",
  };

  it("lets the citizen who booked close a live booking's list", () => {
    expect(guestListState(booking, "u1", now)).toMatchObject({
      open: true,
      canLock: true,
    });
    expect(
      guestListState({ ...booking, status: "pending" }, "u1", now).canLock,
    ).toBe(true);
  });

  it("not anyone else", () => {
    expect(guestListState(booking, "u2", now).canLock).toBe(false);
    expect(guestListState(booking, null, now).canLock).toBe(false);
  });

  it("not once the event has started, or the booking isn't live", () => {
    const started = { ...booking, startAt: "2026-12-01T18:00:00Z" };
    expect(guestListState(started, "u1", now).canLock).toBe(false);
    expect(
      guestListState({ ...booking, status: "cancelled" }, "u1", now).canLock,
    ).toBe(false);
    expect(
      guestListState({ ...booking, startAt: null }, "u1", now).canLock,
    ).toBe(false);
  });
});
