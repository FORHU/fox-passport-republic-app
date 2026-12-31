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
    expect(
      isEventCoordinator({
        isEventCoordinator: false,
        roleType: ["providerFoxer"],
      }),
    ).toBe(false);
  });

  it("does not infer coordinator status from the Provider role alone", () => {
    expect(isEventCoordinator({ roleType: ["providerFoxer"] })).toBe(false);
    expect(isEventCoordinator(null)).toBe(false);
  });
});
