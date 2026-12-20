import { beforeEach, describe, expect, it, vi } from "vitest";
import type { ResourceItem } from "@/features/event/data/eventBuilderData";

/** app#609: moving a saved package between a venue and a Place. */

const calls = vi.hoisted(() => [] as string[]);
const refuse = vi.hoisted(() => new Set<string>());
const record = vi.hoisted(() => ({ template: {} as Record<string, unknown> }));
vi.mock("@/shared/lib/axios", () => {
  const send =
    (method: string) => async (url: string, body?: Record<string, unknown>) => {
      const id = body?.venueId ?? body?.placeId;
      const call = `${method} ${url.replace("/event-templates/t1/", "")}${id ? ` ${id}` : ""}`;
      calls.push(call);
      if (refuse.has(call)) {
        throw { response: { data: { message: `No: ${call}` } } };
      }
      return { data: {} };
    };
  return {
    default: {
      get: async () => ({ data: { template: record.template } }),
      put: send("put"),
      post: send("post"),
      delete: send("delete"),
    },
  };
});
vi.mock("@/shared/api/places", () => ({
  listMyPlaces: async () => [
    { id: "p1", archived: false },
    { id: "p2", archived: false },
    { id: "gone", archived: true },
  ],
}));

import { savePackageSite } from "./packageSite";

const venue = (id: string): ResourceItem => ({
  id,
  name: id,
  cost: 10,
  icon: "location_city",
  desc: "",
  resourceType: "venue",
});
const at = (placeId: string | null, ...venues: string[]) => ({
  placeId,
  baseItems: venues.map(venue),
});
const nowAt = (placeId: string | null, ...venueIds: string[]) => {
  record.template = {
    placeId,
    templateVenues: venueIds.map((venueId) => ({ venueId, agreedPrice: "5" })),
  };
};

describe("savePackageSite", () => {
  beforeEach(() => {
    calls.length = 0;
    refuse.clear();
  });

  it("writes nothing when the location didn't change", async () => {
    nowAt("p1");
    await savePackageSite("t1", at("p1"));
    nowAt(null, "v1", "v2");
    await savePackageSite("t1", at(null, "v1"));
    expect(calls).toEqual([]);
  });

  it("takes the venue out before the Place goes in", async () => {
    nowAt(null, "v1");
    await savePackageSite("t1", at("p1"));
    expect(calls).toEqual(["delete venues/v1", "put place p1"]);
  });

  it("moves from one Place to another in one step", async () => {
    nowAt("p1");
    await savePackageSite("t1", at("p2"));
    expect(calls).toEqual(["put place p2"]);
  });

  it("leaves the Place before the venue goes in", async () => {
    nowAt("p1");
    await savePackageSite("t1", at(null, "v1"));
    expect(calls).toEqual(["delete place", "post venues v1"]);
  });

  it("adds the new venue before the old one goes", async () => {
    nowAt(null, "v1");
    await savePackageSite("t1", at(null, "v2"));
    expect(calls).toEqual(["post venues v2", "delete venues/v1"]);
  });

  it("keeps a venue the editor no longer lists", async () => {
    nowAt(null, "v1");
    await savePackageSite("t1", at(null));
    expect(calls).toEqual([]);
  });

  it("changes nothing for a Place that can't be used", async () => {
    nowAt(null, "v1");
    await expect(savePackageSite("t1", at("gone"))).rejects.toMatchObject({
      message: expect.stringContaining("can't be used"),
      kept: true,
    });
    expect(calls).toEqual([]);
  });

  it("puts the venue back when the Place is refused", async () => {
    nowAt(null, "v1");
    refuse.add("put place p1");
    await expect(savePackageSite("t1", at("p1"))).rejects.toMatchObject({
      message: "No: put place p1",
      kept: true,
    });
    expect(calls.at(-1)).toBe("post venues v1");
  });

  it("puts the Place back when the venue is refused", async () => {
    nowAt("p1");
    refuse.add("post venues v1");
    await expect(savePackageSite("t1", at(null, "v1"))).rejects.toMatchObject({
      message: "No: post venues v1",
      kept: true,
    });
    expect(calls.at(-1)).toBe("put place p1");
  });

  it("says so when the old location can't be put back", async () => {
    nowAt("p1");
    refuse.add("post venues v1").add("put place p1");
    await expect(savePackageSite("t1", at(null, "v1"))).rejects.toMatchObject({
      kept: false,
    });
  });
});
