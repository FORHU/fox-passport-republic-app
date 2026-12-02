import { describe, it, expect } from "vitest";
import { isEventCoordinator } from "@/shared/lib/event-coordinator";

// api#527: an Event Coordinator is a Provider with the event_coordinators
// specialty; the API says so on /profile as isEventCoordinator.
describe("isEventCoordinator", () => {
  it("follows the API's flag once /profile has loaded", () => {
    expect(
      isEventCoordinator({
        isEventCoordinator: true,
        roleType: ["providerFoxer"],
      }),
    ).toBe(true);
    // A legacy organizer role no longer counts once the API has answered.
    expect(
      isEventCoordinator({
        isEventCoordinator: false,
        roleType: ["organizer"],
      }),
    ).toBe(false);
  });

  it("falls back to the legacy organizer role before /profile loads", () => {
    expect(isEventCoordinator({ roleType: ["organizer"] })).toBe(true);
    expect(isEventCoordinator({ roleType: ["providerFoxer"] })).toBe(false);
    expect(isEventCoordinator(null)).toBe(false);
  });
});
