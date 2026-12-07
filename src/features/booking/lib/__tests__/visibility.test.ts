import { describe, it, expect } from "vitest";
import {
  PRIVATE,
  fits,
  fromResponse,
  pick,
  roomFor,
  step,
  toPayload,
  visibilityLabel,
  type EventVisibility,
} from "../visibility";

/** Web parity with mobile#561: the rules the API holds too (api#547). */

const party: EventVisibility = {
  isPublic: true,
  name: "Rooftop party",
  description: "Music and food.",
  openSpots: 3,
};

describe("visibility", () => {
  it("leaves the booked guests not on the guest list as room", () => {
    expect(roomFor(5, 2)).toBe(3);
    expect(roomFor(2, 5)).toBe(0);
  });

  it("always fits when private", () => {
    expect(fits(PRIVATE, 0)).toBe(true);
    expect(fits({ ...party, isPublic: false, name: "" }, 0)).toBe(true);
  });

  it("needs a name, a description and open spots that fit when public", () => {
    expect(fits(party, 3)).toBe(true);
    expect(fits({ ...party, name: "  ab " }, 3)).toBe(false);
    expect(fits({ ...party, name: "x".repeat(101) }, 3)).toBe(false);
    expect(fits({ ...party, description: "   " }, 3)).toBe(false);
    expect(fits({ ...party, description: "x".repeat(1001) }, 3)).toBe(false);
    expect(fits({ ...party, openSpots: 0 }, 3)).toBe(false);
  });

  it("stops fitting when the guest count goes down", () => {
    // 5 booked, 2 listed, 3 open; then down to 4 guests.
    expect(fits(party, roomFor(5, 2))).toBe(true);
    expect(fits(party, roomFor(4, 2))).toBe(false);
    // Or the guest list grows.
    expect(fits(party, roomFor(5, 3))).toBe(false);
  });

  it("opens every free place the first time public is picked", () => {
    expect(pick(PRIVATE, true, 4).openSpots).toBe(4);
    const again = pick({ ...party, isPublic: false }, true, 4);
    expect(again.openSpots).toBe(3);
    expect(again.name).toBe("Rooftop party");
  });

  it("keeps the open spots between 1 and the room", () => {
    expect(step(party, 1, 3).openSpots).toBe(3);
    expect(step(party, -1, 3).openSpots).toBe(2);
    expect(step({ ...party, openSpots: 1 }, -1, 3).openSpots).toBe(1);
    expect(step({ ...party, openSpots: 5 }, -1, 2).openSpots).toBe(2);
  });

  it("sends only what the API takes", () => {
    expect(toPayload(PRIVATE)).toEqual({ visibility: "private" });
    expect(toPayload({ ...party, name: " Rooftop party " })).toEqual({
      visibility: "public",
      name: "Rooftop party",
      description: "Music and food.",
      openSpots: 3,
    });
  });

  it("reads the API's answer", () => {
    expect(
      fromResponse({
        visibility: "public",
        name: "Rooftop party",
        description: "Music and food.",
        openSpots: 3,
        maxOpenSpots: 3,
      }),
    ).toEqual(party);
    expect(
      fromResponse({
        visibility: "private",
        name: null,
        description: null,
        openSpots: 0,
        maxOpenSpots: 5,
      }),
    ).toEqual(PRIVATE);
  });

  it("labels the choice", () => {
    expect(visibilityLabel(PRIVATE)).toBe("Private");
    expect(visibilityLabel(party)).toBe("Public, 3 open spots");
    expect(visibilityLabel({ ...party, openSpots: 1 })).toBe(
      "Public, 1 open spot",
    );
  });
});
