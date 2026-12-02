import api from "@/shared/lib/axios";
import type {
  CreateFundingRequestDto,
  FundingRequest,
  OwnEvent,
} from "../types/fundingRequest.types";

// /v1/funding-requests (api#537 phase 4). Every answer is `{ success, data }`.

export async function createFundingRequest(
  data: CreateFundingRequestDto,
): Promise<FundingRequest> {
  const res = await api.post("/funding-requests", data);
  return res.data?.data;
}

/** The board every Investor sees: requests still taking answers. */
export async function fetchOpenFundingRequests(): Promise<FundingRequest[]> {
  const res = await api.get("/funding-requests/open", {
    params: { limit: 50 },
  });
  return res.data?.data?.items ?? [];
}

/** The Event Foxer's own requests, newest first. */
export async function fetchMyFundingRequests(): Promise<FundingRequest[]> {
  const res = await api.get("/funding-requests/mine");
  return res.data?.data ?? [];
}

export async function closeFundingRequest(id: string): Promise<FundingRequest> {
  const res = await api.patch(`/funding-requests/${id}/close`);
  return res.data?.data;
}

/** Events this user owns that haven't started, the ones they can ask for. */
export async function fetchMyUpcomingEvents(
  organizerId: string,
): Promise<OwnEvent[]> {
  // Answers `{ events, total }`, newest first, 50 at most per page.
  const res = await api.get("/events", {
    params: { organizerId, limit: 50 },
  });
  const list: unknown[] = Array.isArray(res.data?.events)
    ? res.data.events
    : [];
  const now = Date.now();
  return (list as OwnEvent[]).filter(
    (e) => e?.id && (!e.startAt || new Date(e.startAt).getTime() > now),
  );
}
