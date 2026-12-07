// An Event Foxer asking every Investor for funds or services for one of their
// upcoming Events (api#537 phase 4). Mirrors the API's FundingRequest.

export type FundingNeed = "funds" | "services" | "both";
export type FundingRequestStatus = "open" | "answered" | "closed";

export const FUNDING_NEED_LABEL: Record<FundingNeed, string> = {
  funds: "Funds",
  services: "Services",
  both: "Funds and services",
};

export interface FundingRequest {
  id: string;
  requesterId: string;
  eventId: string;
  purpose: string;
  needs: FundingNeed;
  amountNeeded?: number | string | null;
  servicesNeeded: string[];
  status: FundingRequestStatus;
  closedAt?: string | null;
  createdAt: string;
  requester?: { id: string; name: string; username?: string | null } | null;
  event?: {
    id: string;
    name: string;
    startAt?: string | null;
    targetCity?: string | null;
  } | null;
  _count?: { proposals: number };
}

export interface CreateFundingRequestDto {
  eventId: string;
  purpose: string;
  needs: FundingNeed;
  amountNeeded?: number;
  servicesNeeded?: string[];
}

/** One of the Event Foxer's own Events, to ask for. */
export interface OwnEvent {
  id: string;
  name: string;
  startAt?: string | null;
}
