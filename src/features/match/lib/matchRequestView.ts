import type {
  MatchQuote,
  MatchRequest,
  MatchRequestKind,
  MatchRequestState,
} from "../types/matchRequest";
import { FINISHED_STATES } from "../types/matchRequest";

/**
 * What a match request looks like to the person viewing it, and what they may
 * do now (app#445). The API checks every step again; this only decides which
 * buttons to show, so nobody is offered a step the API would refuse.
 */

export type Viewer = "client" | "foxer" | "mayor" | "none";

export const STATE_LABEL: Record<MatchRequestState, string> = {
  awaiting_mayor: "Waiting for the venue",
  awaiting_foxer: "Waiting for the Event Foxer",
  awaiting_quote: "Quotation being prepared",
  quoted: "Quotation sent",
  accepted: "Ready to pay",
  paid: "Booked",
  declined: "Declined",
  expired: "Expired",
  cancelled: "Cancelled",
};

export const KIND_LABEL: Record<MatchRequestKind, string> = {
  package: "Package",
  venue: "Venue",
  own_idea: "Own idea",
};

export type StateTone = "waiting" | "action" | "done" | "ended";

export function stateTone(state: MatchRequestState): StateTone {
  if (state === "paid") return "done";
  if (FINISHED_STATES.includes(state)) return "ended";
  if (state === "quoted" || state === "accepted") return "action";
  return "waiting";
}

export function viewerOf(
  r: Pick<MatchRequest, "clientId" | "foxerId" | "mayorId">,
  userId: string | null | undefined,
): Viewer {
  if (!userId) return "none";
  if (r.clientId === userId) return "client";
  if (r.foxerId === userId) return "foxer";
  if (r.mayorId === userId) return "mayor";
  return "none";
}

/** Where the event happens, as the request names it. */
export function locationOf(r: MatchRequest): string {
  if (r.place) return [r.place.name, r.place.city].filter(Boolean).join(", ");
  if (r.venue) return [r.venue.name, r.venue.city].filter(Boolean).join(", ");
  if (r.template) return r.template.name;
  return "—";
}

/** The quotation waiting for the Citizen's answer, if any. */
export function openQuote(quotes: MatchQuote[]): MatchQuote | null {
  return quotes.find((q) => q.status === "sent") ?? null;
}

export interface Actions {
  mayorRespond: boolean;
  foxerRespond: boolean;
  sendQuote: boolean;
  answerQuote: boolean;
  pay: boolean;
  cancel: boolean;
}

export function actionsFor(
  viewer: Viewer,
  r: Pick<MatchRequest, "state" | "bookingId">,
  quotes: MatchQuote[] = [],
): Actions {
  const s = r.state;
  const finished = FINISHED_STATES.includes(s);
  return {
    mayorRespond: viewer === "mayor" && s === "awaiting_mayor",
    foxerRespond: viewer === "foxer" && s === "awaiting_foxer",
    sendQuote: viewer === "foxer" && s === "awaiting_quote",
    answerQuote:
      viewer === "client" && s === "quoted" && openQuote(quotes) !== null,
    pay: viewer === "client" && s === "accepted",
    // Once payment has started the booking is cancelled instead.
    cancel: viewer === "client" && !finished && !r.bookingId,
  };
}

/** A decimal string from the API as a number. */
export const money = (value: string | number | null | undefined): number =>
  Number(value ?? 0);

/**
 * The calendar day of an API timestamp where the viewer is, as `YYYY-MM-DD`.
 * Not `iso.slice(0, 10)`: that is the UTC day, a day early for an event at
 * midnight in Manila.
 */
export function localDay(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
