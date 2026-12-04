import { describe, it, expect } from "vitest";
import {
  NOT_ALLOWED_TO_CHECK_IN,
  guestCheckInMessage,
  guestListLoadMessage,
} from "../doorErrors";

const fail = (status: number, message?: string) => ({
  response: { status, data: message ? { message } : {} },
});

describe("guestCheckInMessage", () => {
  it("refuses kindly, never with the API's own text", () => {
    const msg = guestCheckInMessage(
      fail(403, "Unauthorized — you are not the host of this event"),
    );
    expect(msg).toBe(NOT_ALLOWED_TO_CHECK_IN);
    expect(msg).not.toMatch(/unauthorized/i);
  });

  it("says an unknown code isn't recognised", () => {
    expect(guestCheckInMessage(fail(404, "Invalid ticket code"))).toMatch(
      /don't recognise that code/i,
    );
  });

  it("says a repeat scan is already checked in", () => {
    expect(guestCheckInMessage(fail(409, "Attendee already checked in"))).toBe(
      "This guest is already checked in.",
    );
  });

  it("passes on the API's other plain 409 reasons", () => {
    expect(guestCheckInMessage(fail(409, "This event is over."))).toBe(
      "This event is over.",
    );
  });

  it("falls back for network and server errors", () => {
    expect(guestCheckInMessage(new Error("Network Error"))).toBe(
      "Something went wrong. Try again.",
    );
    expect(guestCheckInMessage(fail(500, "boom"))).toBe(
      "Something went wrong. Try again.",
    );
  });
});

describe("guestListLoadMessage", () => {
  it("refuses kindly when the booking isn't the viewer's to see", () => {
    expect(guestListLoadMessage(fail(404))).toBe(
      "You can't see this booking's guests.",
    );
    expect(guestListLoadMessage(fail(403))).toBe(
      "You can't see this booking's guests.",
    );
  });

  it("offers a retry for anything else", () => {
    expect(guestListLoadMessage(fail(500))).toBe(
      "We couldn't load the guest list.",
    );
  });
});
