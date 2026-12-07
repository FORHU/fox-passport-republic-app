import { describe, it, expect } from "vitest";
import {
  actionsFor,
  localDay,
  locationOf,
  openQuote,
  stateTone,
  viewerOf,
} from "../matchRequestView";
import type {
  MatchQuote,
  MatchRequest,
  MatchRequestState,
} from "@/features/match/types/matchRequest";

/** app#445: who may do what on a match request, by state. */

const ids = { clientId: "c", foxerId: "f", mayorId: "m" };

const quote = (status: MatchQuote["status"]): MatchQuote => ({
  id: `q-${status}`,
  status,
  expiresAt: "2026-12-10T00:00:00.000Z",
  note: null,
  declineReason: null,
  respondedAt: null,
  itemsTotal: "100.00",
  platformFeeAmount: "5.00",
  processingFeeAmount: "3.00",
  totalAmount: "108.00",
  createdAt: "2026-12-04T00:00:00.000Z",
  lines: [],
});

const at = (state: MatchRequestState, bookingId: string | null = null) => ({
  state,
  bookingId,
});

describe("viewerOf", () => {
  it("tells the Citizen, the Event Foxer and the Mayor apart", () => {
    expect(viewerOf(ids, "c")).toBe("client");
    expect(viewerOf(ids, "f")).toBe("foxer");
    expect(viewerOf(ids, "m")).toBe("mayor");
    expect(viewerOf(ids, "x")).toBe("none");
    expect(viewerOf(ids, null)).toBe("none");
  });
});

describe("actionsFor", () => {
  it("lets only the Mayor answer while the venue decides", () => {
    expect(actionsFor("mayor", at("awaiting_mayor")).mayorRespond).toBe(true);
    expect(actionsFor("foxer", at("awaiting_mayor")).foxerRespond).toBe(false);
    expect(actionsFor("mayor", at("awaiting_foxer")).mayorRespond).toBe(false);
  });

  it("lets only the Event Foxer accept, then quote", () => {
    expect(actionsFor("foxer", at("awaiting_foxer")).foxerRespond).toBe(true);
    expect(actionsFor("client", at("awaiting_foxer")).foxerRespond).toBe(false);
    expect(actionsFor("foxer", at("awaiting_quote")).sendQuote).toBe(true);
    expect(actionsFor("mayor", at("awaiting_quote")).sendQuote).toBe(false);
  });

  it("lets the Citizen answer only an open quotation", () => {
    expect(
      actionsFor("client", at("quoted"), [quote("sent")]).answerQuote,
    ).toBe(true);
    expect(
      actionsFor("client", at("quoted"), [quote("declined")]).answerQuote,
    ).toBe(false);
    expect(actionsFor("foxer", at("quoted"), [quote("sent")]).answerQuote).toBe(
      false,
    );
  });

  it("lets the Citizen pay only once accepted", () => {
    expect(actionsFor("client", at("accepted")).pay).toBe(true);
    expect(actionsFor("client", at("quoted")).pay).toBe(false);
    expect(actionsFor("foxer", at("accepted")).pay).toBe(false);
  });

  it("lets the Citizen cancel until it ends or payment starts", () => {
    expect(actionsFor("client", at("awaiting_foxer")).cancel).toBe(true);
    expect(actionsFor("client", at("accepted", "b1")).cancel).toBe(false);
    for (const s of ["paid", "declined", "expired", "cancelled"] as const) {
      expect(actionsFor("client", at(s)).cancel).toBe(false);
    }
    expect(actionsFor("foxer", at("awaiting_foxer")).cancel).toBe(false);
  });

  it("offers nothing to someone not on the request", () => {
    expect(
      Object.values(actionsFor("none", at("quoted"), [quote("sent")])),
    ).not.toContain(true);
  });
});

describe("display helpers", () => {
  it("finds the quotation waiting for an answer", () => {
    expect(openQuote([quote("declined"), quote("sent")])?.id).toBe("q-sent");
    expect(openQuote([quote("expired")])).toBeNull();
  });

  it("names the place, then the venue, then the package", () => {
    const base = {
      place: null,
      venue: null,
      template: null,
    } as unknown as MatchRequest;
    expect(
      locationOf({ ...base, place: { id: "p", name: "Home", city: "Davao" } }),
    ).toBe("Home, Davao");
    expect(
      locationOf({ ...base, venue: { id: "v", name: "Sky Hall", city: null } }),
    ).toBe("Sky Hall");
    expect(locationOf({ ...base, template: { id: "t", name: "Fiesta" } })).toBe(
      "Fiesta",
    );
  });

  it("marks what needs the Citizen and what has ended", () => {
    expect(stateTone("quoted")).toBe("action");
    expect(stateTone("paid")).toBe("done");
    expect(stateTone("expired")).toBe("ended");
    expect(stateTone("awaiting_mayor")).toBe("waiting");
  });
});

describe("localDay", () => {
  it("gives the viewer's calendar day, not the UTC one", () => {
    const midnight = new Date(2026, 11, 20, 0, 0, 0); // local midnight
    expect(localDay(midnight.toISOString())).toBe("2026-12-20");
    const late = new Date(2026, 11, 20, 23, 59, 59);
    expect(localDay(late.toISOString())).toBe("2026-12-20");
  });
});
