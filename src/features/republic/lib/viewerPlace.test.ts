import { describe, it, expect, beforeEach, vi } from "vitest";
import { findViewerPlace } from "./viewerPlace";

const geo = vi.hoisted(() => ({ fetchNearestPlace: vi.fn() }));
vi.mock("@/shared/api/geo", () => geo);

type Ok = (p: { coords: { latitude: number; longitude: number } }) => void;

const browser = (answer: (ok: Ok, no: () => void) => void) =>
  Object.defineProperty(navigator, "geolocation", {
    configurable: true,
    value: { getCurrentPosition: answer },
  });

const here: Parameters<typeof browser>[0] = (ok) =>
  ok({ coords: { latitude: 10.3, longitude: 123.9 } });

beforeEach(() => geo.fetchNearestPlace.mockReset());

describe("findViewerPlace (api#646)", () => {
  it("gives the country, province and city the viewer is in", async () => {
    browser(here);
    geo.fetchNearestPlace.mockResolvedValue({
      countryCode: "PH",
      stateName: "Cebu",
      city: "Cebu City",
    });
    await expect(findViewerPlace()).resolves.toEqual({
      country: "PH",
      province: "Cebu",
      city: "Cebu City",
    });
    expect(geo.fetchNearestPlace).toHaveBeenCalledWith(10.3, 123.9);
  });

  it("says to allow access when it is denied", async () => {
    browser((_ok, no) => no());
    await expect(findViewerPlace()).rejects.toThrow("Allow location access");
    expect(geo.fetchNearestPlace).not.toHaveBeenCalled();
  });

  it("says so when the position can't be named", async () => {
    browser(here);
    geo.fetchNearestPlace.mockResolvedValue(null);
    await expect(findViewerPlace()).rejects.toThrow("Couldn't work out");
  });
});
