import api from "@/shared/lib/axios";
import type {
  MatchQuote,
  MatchRequest,
  MatchRequestDetail,
  MyPlace,
  PayMatchRequestResult,
  QuoteLineInput,
  SubmitMatchRequest,
} from "../types/matchRequest";

/**
 * `/v1/match-requests` (api#525, api#526, app#445). Every read and step is
 * checked by the API: only Citizens send, only the Event Foxer asked
 * answers, the Mayor sees no quotations, and anyone not on a request gets
 * 404. Errors are left as axios errors, so callers can read the API's
 * message and code with `getApiErrorMessage` / `apiErrorCode`.
 */

const base = "/match-requests";

export async function submitMatchRequest(
  body: SubmitMatchRequest,
): Promise<MatchRequest> {
  const { data } = await api.post(base, body);
  return data.data;
}

/** The Citizen's own requests, newest first. */
export async function listMyMatchRequests(): Promise<MatchRequest[]> {
  const { data } = await api.get(`${base}/mine`);
  return data.data ?? [];
}

/** Requests waiting on this account, as Event Foxer or as a venue's Mayor. */
export async function listMatchRequestInbox(): Promise<MatchRequest[]> {
  const { data } = await api.get(`${base}/inbox`);
  return data.data ?? [];
}

export async function getMatchRequest(id: string): Promise<MatchRequestDetail> {
  const { data } = await api.get(`${base}/${id}`);
  return data.data;
}

export async function respondAsMayor(
  id: string,
  accept: boolean,
  reason?: string,
): Promise<MatchRequest> {
  const { data } = await api.post(`${base}/${id}/mayor-response`, {
    accept,
    ...(reason ? { reason } : {}),
  });
  return data.data;
}

export async function respondAsFoxer(
  id: string,
  accept: boolean,
  reason?: string,
): Promise<MatchRequest> {
  const { data } = await api.post(`${base}/${id}/foxer-response`, {
    accept,
    ...(reason ? { reason } : {}),
  });
  return data.data;
}

export async function cancelMatchRequest(id: string): Promise<MatchRequest> {
  const { data } = await api.post(`${base}/${id}/cancel`, {});
  return data.data;
}

/** Books the accepted request; `clientSecret` is null when nothing is due. */
export async function payMatchRequest(
  id: string,
): Promise<PayMatchRequestResult> {
  const { data } = await api.post(`${base}/${id}/pay`, {});
  return { ...data.data, clientSecret: data.data?.clientSecret ?? null };
}

export async function sendQuote(
  id: string,
  lines: QuoteLineInput[],
  note?: string,
): Promise<MatchQuote> {
  const { data } = await api.post(`${base}/${id}/quote`, {
    lines,
    ...(note ? { note } : {}),
  });
  return data.data;
}

export async function acceptQuote(id: string): Promise<MatchRequestDetail> {
  const { data } = await api.post(`${base}/${id}/quote/accept`, {});
  return data.data;
}

export async function declineQuote(
  id: string,
  reason?: string,
): Promise<MatchRequestDetail> {
  const { data } = await api.post(`${base}/${id}/quote/decline`, {
    ...(reason ? { reason } : {}),
  });
  return data.data;
}

/** The signed-in Citizen's Places (api#518), for an own-idea request. */
export async function listMyPlaces(): Promise<MyPlace[]> {
  const { data } = await api.get("/places/mine");
  return data.data ?? [];
}

/** A Foxer's own service or gear, as a quotation line can name it. */
export interface QuotableListing {
  kind: "service" | "asset";
  id: string;
  name: string;
  price: number;
  currency: string | null;
  status: string;
}

const listOf = (data: unknown): Record<string, unknown>[] => {
  const d = data as Record<string, unknown> | undefined;
  const raw =
    d?.services ?? d?.assets ?? d?.data ?? (Array.isArray(data) ? data : []);
  return Array.isArray(raw) ? (raw as Record<string, unknown>[]) : [];
};

const toListing =
  (kind: QuotableListing["kind"]) =>
  (r: Record<string, unknown>): QuotableListing => ({
    kind,
    id: String(r.id),
    name: String(r.name ?? ""),
    price: Number(r.price ?? 0),
    currency: typeof r.currency === "string" ? r.currency : null,
    status: String(r.status ?? ""),
  });

/**
 * The Foxer's own services and gear that can be quoted now. The API checks
 * again when the quotation is sent (owner, availability, currency).
 */
export async function listQuotableListings(
  ownerId: string,
): Promise<QuotableListing[]> {
  const [services, assets] = await Promise.all([
    api.get("/service", { params: { ownerId } }),
    api.get("/asset", { params: { ownerId } }),
  ]);
  return [
    ...listOf(services.data).map(toListing("service")),
    ...listOf(assets.data).map(toListing("asset")),
  ].filter((l) => l.status === "available");
}
