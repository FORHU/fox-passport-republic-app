import { describe, it, expect } from "vitest";
import { buildMatchRequest } from "../buildMatchRequest";

/** app#445: a match request names exactly one location. */

const draft = {
  foxerId: "f1",
  startDate: "2026-12-20",
  endDate: "2026-12-21",
  guests: 30,
};

describe("buildMatchRequest", () => {
  it("sends a package by its id", () => {
    expect(
      buildMatchRequest({ ...draft, kind: "package", templateId: "t1" }),
    ).toMatchObject({ kind: "package", templateId: "t1", foxerId: "f1" });
  });

  it("sends a venue by its id", () => {
    const body = buildMatchRequest({ ...draft, kind: "venue", venueId: "v1" });
    expect(body).toMatchObject({ kind: "venue", venueId: "v1" });
    expect(body).not.toHaveProperty("templateId");
    expect(body).not.toHaveProperty("placeId");
  });

  it("sends an own idea at one of the Citizen's Places", () => {
    expect(
      buildMatchRequest({ ...draft, kind: null, placeId: "p1" }),
    ).toMatchObject({ kind: "own_idea", placeId: "p1" });
  });

  it("can't send an own idea without a Place", () => {
    expect(buildMatchRequest({ ...draft, kind: null })).toBeNull();
    expect(
      buildMatchRequest({ ...draft, kind: null, placeId: null }),
    ).toBeNull();
  });

  it("never falls back to an own idea when a package or venue lacks its id", () => {
    expect(
      buildMatchRequest({ ...draft, kind: "package", placeId: "p1" }),
    ).toBeNull();
    expect(
      buildMatchRequest({ ...draft, kind: "venue", placeId: "p1" }),
    ).toBeNull();
  });

  it("can't send without a date", () => {
    expect(
      buildMatchRequest({ ...draft, startDate: "", kind: null, placeId: "p1" }),
    ).toBeNull();
  });

  it("covers whole days, start to end", () => {
    const body = buildMatchRequest(
      { ...draft, kind: null, placeId: "p1" },
      new Date("2026-12-01T09:00:00"),
    )!;
    expect(new Date(body.startAt).getHours()).toBe(0);
    expect(new Date(body.endAt!).getDate()).toBe(21);
    expect(new Date(body.endAt!).getHours()).toBe(23);
  });

  it("is a single day when there's no end date", () => {
    const body = buildMatchRequest({
      ...draft,
      endDate: "",
      kind: null,
      placeId: "p1",
    })!;
    expect(new Date(body.endAt!).getDate()).toBe(20);
  });

  it("keeps a note only when there is one", () => {
    expect(
      buildMatchRequest({ ...draft, kind: null, placeId: "p1", note: "  " }),
    ).not.toHaveProperty("note");
    expect(
      buildMatchRequest({ ...draft, kind: null, placeId: "p1", note: " Hi " }),
    ).toMatchObject({ note: "Hi" });
  });

  it("starts today's request at the next full hour, not at midnight", () => {
    const now = new Date("2026-12-20T14:25:00");
    const body = buildMatchRequest(
      { ...draft, kind: null, placeId: "p1" },
      now,
    )!;
    const start = new Date(body.startAt);
    expect(start > now).toBe(true);
    expect(start.getHours()).toBe(15);
    expect(start.getMinutes()).toBe(0);
  });

  it("keeps midnight for a later day", () => {
    const now = new Date("2026-12-18T14:25:00");
    const body = buildMatchRequest(
      { ...draft, kind: null, placeId: "p1" },
      now,
    )!;
    expect(new Date(body.startAt).getHours()).toBe(0);
    expect(new Date(body.startAt).getDate()).toBe(20);
  });
});
