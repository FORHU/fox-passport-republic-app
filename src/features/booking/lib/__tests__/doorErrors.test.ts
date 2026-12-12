import { describe, it, expect } from "vitest";
import { NOT_ALLOWED_TO_CHECK_IN, personCheckInMessage } from "../doorErrors";

const fail = (status: number, message?: string) => ({
  response: { status, data: message ? { message } : {} },
});

describe("personCheckInMessage", () => {
  it("refuses kindly, never with the API's own text", () => {
    const msg = personCheckInMessage(
      fail(403, "Unauthorized — you are not the host of this event"),
    );
    expect(msg).toBe(NOT_ALLOWED_TO_CHECK_IN);
    expect(msg).not.toMatch(/unauthorized/i);
  });

  it("passes on the API's plain 404 text, with a fallback", () => {
    expect(personCheckInMessage(fail(404, "Not on an event here today"))).toBe(
      "Not on an event here today",
    );
    expect(personCheckInMessage(fail(404))).toBe(
      "This person isn't on an event here today.",
    );
  });

  it("says a repeat scan is already checked in", () => {
    expect(personCheckInMessage(fail(409, "Already checked in"))).toBe(
      "This person is already checked in.",
    );
  });

  it("passes on the API's other plain 409 reasons", () => {
    expect(personCheckInMessage(fail(409, "This event is over."))).toBe(
      "This event is over.",
    );
  });

  it("falls back for network and server errors", () => {
    expect(personCheckInMessage(new Error("Network Error"))).toBe(
      "Something went wrong. Try again.",
    );
    expect(personCheckInMessage(fail(500, "boom"))).toBe(
      "Something went wrong. Try again.",
    );
  });
});
