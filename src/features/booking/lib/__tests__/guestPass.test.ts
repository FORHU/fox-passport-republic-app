import { describe, expect, it } from "vitest";
import { guestPass } from "../guestPass";

const now = new Date("2026-12-20T10:00:00Z");
const ahead = {
  status: "confirmed",
  startAt: "2026-12-21T10:00:00Z",
  endAt: "2026-12-21T16:00:00Z",
};
const on = { ...ahead, startAt: "2026-12-20T09:00:00Z" };
const over = { ...on, endAt: "2026-12-20T10:00:00Z" };

describe("guestPass", () => {
  it.each([
    [ahead, "pending", "answer"],
    [ahead, "accepted", "going"],
    [ahead, "declined", "declined"],
    [on, "pending", "too_late"],
    [on, "accepted", "going"],
    [on, "declined", null],
    [over, "accepted", null],
    [{ ...ahead, status: "cancelled" }, "accepted", null],
    [{ ...ahead, status: "completed" }, "accepted", null],
    [{ ...ahead, status: "pending" }, "accepted", null],
    [{ ...ahead, event: { eventStatus: "cancelled" } }, "accepted", null],
  ])("%j, %s → %s", (booking, inviteStatus, pass) => {
    expect(guestPass(booking, { inviteStatus }, now)).toBe(pass);
  });

  it("puts turning up before the answer, and needs an entry", () => {
    const entry = { inviteStatus: "accepted", checkedIn: true };
    expect(guestPass(on, entry, now)).toBe("checked_in");
    expect(guestPass(ahead, undefined, now)).toBeNull();
  });
});
