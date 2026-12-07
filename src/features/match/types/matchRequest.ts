/**
 * Match requests (epic api#517, app#445): a Citizen asks an Event Foxer for
 * an event as a package, at a Venue, or as their own idea at one of their
 * Places. Shapes follow the API's `/v1/match-requests` responses. Money
 * fields are Prisma decimals, which arrive as strings.
 */

export type MatchRequestKind = "package" | "venue" | "own_idea";

export type MatchRequestState =
  | "awaiting_mayor"
  | "awaiting_foxer"
  | "awaiting_quote"
  | "quoted"
  | "accepted"
  | "paid"
  | "declined"
  | "expired"
  | "cancelled";

export type MatchQuoteStatus = "sent" | "accepted" | "declined" | "expired";

export type MatchQuoteLineKind = "service" | "asset" | "venue";

interface Person {
  id: string;
  name: string | null;
  imgId?: string | null;
}

export interface MatchRequest {
  id: string;
  clientId: string;
  foxerId: string;
  kind: MatchRequestKind;
  templateId: string | null;
  venueId: string | null;
  placeId: string | null;
  startAt: string;
  endAt: string;
  guestCount: number;
  note: string | null;
  state: MatchRequestState;
  mayorId: string | null;
  mayorDeadline: string | null;
  declineReason: string | null;
  eventId: string | null;
  bookingId: string | null;
  createdAt: string;
  updatedAt: string;
  client: Person;
  foxer: Person;
  mayor: Person | null;
  template: { id: string; name: string } | null;
  venue: { id: string; name: string; city: string | null } | null;
  /** Never the address: that is shared only once the event is booked. */
  place: { id: string; name: string; city: string | null } | null;
  booking: { id: string; status: string; totalAmount: string } | null;
}

export interface MatchRequestHistoryEntry {
  fromState: MatchRequestState | null;
  toState: MatchRequestState;
  actorId: string | null;
  note: string | null;
  createdAt: string;
}

export interface MatchQuoteLine {
  id: string;
  kind: MatchQuoteLineKind;
  serviceId: string | null;
  assetId: string | null;
  venueId: string | null;
  quantity: number;
  agreedPrice: string;
  service: { id: string; name: string } | null;
  asset: { id: string; name: string } | null;
  venue: { id: string; name: string } | null;
}

export interface MatchQuote {
  id: string;
  status: MatchQuoteStatus;
  expiresAt: string;
  note: string | null;
  declineReason: string | null;
  respondedAt: string | null;
  itemsTotal: string;
  platformFeeAmount: string;
  processingFeeAmount: string;
  totalAmount: string;
  createdAt: string;
  lines: MatchQuoteLine[];
}

/** One request with its history and quotations (empty for the Mayor). */
export interface MatchRequestDetail extends MatchRequest {
  history: MatchRequestHistoryEntry[];
  quotes: MatchQuote[];
}

/** Exactly one location: a package, a Venue, or one of the Citizen's Places. */
export type SubmitMatchRequest = {
  foxerId: string;
  startAt: string;
  endAt?: string;
  guestCount: number;
  note?: string;
} & (
  | { kind: "package"; templateId: string }
  | { kind: "venue"; venueId: string }
  | { kind: "own_idea"; placeId: string }
);

export interface QuoteLineInput {
  kind: "service" | "asset";
  listingId: string;
  quantity?: number;
  price: number;
}

export interface PayMatchRequestResult {
  matchRequestId: string;
  eventId: string;
  bookingId: string;
  total: number;
  /** Absent when nothing is due (total 0). */
  clientSecret: string | null;
}

/** A Place as its creator sees it (`GET /v1/places/mine`). */
export interface MyPlace {
  type: "place";
  id: string;
  name: string;
  city: string;
  state: string | null;
  country: string;
  addressLine: string;
  lat: number;
  lng: number;
  notes: string | null;
  archived: boolean;
}

/** States in which nothing more will happen to the request. */
export const FINISHED_STATES: readonly MatchRequestState[] = [
  "paid",
  "declined",
  "expired",
  "cancelled",
];
