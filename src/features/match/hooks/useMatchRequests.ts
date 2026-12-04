"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  acceptQuote,
  cancelMatchRequest,
  declineQuote,
  getMatchRequest,
  listMatchRequestInbox,
  listMyMatchRequests,
  listMyPlaces,
  listQuotableListings,
  payMatchRequest,
  respondAsFoxer,
  respondAsMayor,
  sendQuote,
  submitMatchRequest,
} from "../api/matchRequests";
import type { QuoteLineInput, SubmitMatchRequest } from "../types/matchRequest";

/**
 * Match requests on the web (app#445). Never cached across steps: every
 * mutation refreshes the lists and the request it touched, so the Citizen and
 * the Event Foxer always act on the state the API holds.
 */
export const matchRequestKeys = {
  all: ["match-requests"] as const,
  mine: ["match-requests", "mine"] as const,
  inbox: ["match-requests", "inbox"] as const,
  detail: (id: string) => ["match-requests", "detail", id] as const,
  places: ["match-requests", "my-places"] as const,
  listings: (ownerId: string) =>
    ["match-requests", "quotable", ownerId] as const,
};

export function useMyMatchRequests(enabled = true) {
  return useQuery({
    queryKey: matchRequestKeys.mine,
    queryFn: listMyMatchRequests,
    enabled,
  });
}

export function useMatchRequestInbox(enabled = true) {
  return useQuery({
    queryKey: matchRequestKeys.inbox,
    queryFn: listMatchRequestInbox,
    enabled,
  });
}

export function useMatchRequest(id: string | null | undefined) {
  return useQuery({
    queryKey: matchRequestKeys.detail(id ?? ""),
    queryFn: () => getMatchRequest(id!),
    enabled: !!id,
    // A 404 means "not yours or gone"; asking again won't change that.
    retry: false,
  });
}

export function useMyPlaces(enabled = true) {
  return useQuery({
    queryKey: matchRequestKeys.places,
    queryFn: listMyPlaces,
    enabled,
  });
}

/** The Foxer's own available services and gear, for a quotation. */
export function useQuotableListings(ownerId: string | null | undefined) {
  return useQuery({
    queryKey: matchRequestKeys.listings(ownerId ?? ""),
    queryFn: () => listQuotableListings(ownerId!),
    enabled: !!ownerId,
  });
}

/** Refreshes every match-request list and the one request a step touched. */
function useRefresh() {
  const queryClient = useQueryClient();
  return (id?: string) => {
    queryClient.invalidateQueries({ queryKey: matchRequestKeys.mine });
    queryClient.invalidateQueries({ queryKey: matchRequestKeys.inbox });
    if (id) {
      queryClient.invalidateQueries({ queryKey: matchRequestKeys.detail(id) });
    }
  };
}

export function useSubmitMatchRequest() {
  const refresh = useRefresh();
  return useMutation({
    mutationFn: (body: SubmitMatchRequest) => submitMatchRequest(body),
    onSuccess: (r) => refresh(r.id),
  });
}

/** Every step on one request, for the request page. */
export function useMatchRequestActions(id: string) {
  const refresh = useRefresh();
  const after = { onSuccess: () => refresh(id) };

  return {
    mayorRespond: useMutation({
      mutationFn: (v: { accept: boolean; reason?: string }) =>
        respondAsMayor(id, v.accept, v.reason),
      ...after,
    }),
    foxerRespond: useMutation({
      mutationFn: (v: { accept: boolean; reason?: string }) =>
        respondAsFoxer(id, v.accept, v.reason),
      ...after,
    }),
    cancel: useMutation({ mutationFn: () => cancelMatchRequest(id), ...after }),
    sendQuote: useMutation({
      mutationFn: (v: { lines: QuoteLineInput[]; note?: string }) =>
        sendQuote(id, v.lines, v.note),
      ...after,
    }),
    acceptQuote: useMutation({ mutationFn: () => acceptQuote(id), ...after }),
    declineQuote: useMutation({
      mutationFn: (reason?: string) => declineQuote(id, reason),
      ...after,
    }),
    pay: useMutation({ mutationFn: () => payMatchRequest(id), ...after }),
  };
}
