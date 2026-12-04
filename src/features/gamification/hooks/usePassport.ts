"use client";

import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import {
  getMyPassport,
  getAllBadges,
  getUserPassport,
  mapPaths,
  mapStamps,
  mapBadges,
  getOutgoingMatchRequests,
  getIncomingMatchRequests,
  getClientMatchRequests,
  respondToMatch,
  getMatchPreview,
} from "../api/passport";
import { acceptMatch, declineMatch } from "@/shared/api/matches";
import type { MatchDeclineReason } from "@/features/gamification/lib/matchDeclineReasons";

export function useMyPassport() {
  const passportQuery = useQuery({
    queryKey: ["passport", "me"],
    queryFn: getMyPassport,
  });

  const badgesQuery = useQuery({
    queryKey: ["passport", "badges"],
    queryFn: getAllBadges,
  });

  const passport = passportQuery.data;
  const allBadges = badgesQuery.data ?? [];

  const paths = passport ? mapPaths(passport.paths) : [];
  const stamps = passport ? mapStamps(passport.stamps) : [];
  const badges = passport ? mapBadges(allBadges, passport.userBadges) : [];
  const perks: string[] = passport?.perks ?? [];

  return {
    passport,
    paths,
    stamps,
    badges,
    perks,
    isLoading: passportQuery.isLoading || badgesQuery.isLoading,
    isError: passportQuery.isError || badgesQuery.isError,
  };
}

export function useOutgoingMatchRequests(enabled = true) {
  return useQuery({
    queryKey: ["matches", "outgoing"],
    queryFn: getOutgoingMatchRequests,
    enabled,
  });
}

export function useIncomingMatchRequests(enabled = true) {
  return useQuery({
    queryKey: ["matches", "incoming"],
    queryFn: getIncomingMatchRequests,
    enabled,
  });
}

export function useClientMatchRequests(offset = 0, enabled = true) {
  return useQuery({
    queryKey: ["matches", "client-inbox", offset],
    queryFn: () => getClientMatchRequests(10, offset),
    enabled,
  });
}

/**
 * The whole package behind a request, for its Supplier (api#600). Under
 * "matches", so answering the request refreshes it too.
 */
export function useMatchPreview(request: { id: string; type: string } | null) {
  return useQuery({
    queryKey: ["matches", "preview", request?.type, request?.id],
    queryFn: () => getMatchPreview(request!.id, request!.type),
    enabled: request !== null,
  });
}

export function useRespondToMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      matchId,
      type,
      status,
      decline,
    }: {
      matchId: string;
      type: string;
      status: "accepted" | "declined";
      /** Required to decline (api#447). */
      decline?: { reason: MatchDeclineReason; note?: string };
    }) => respondToMatch(matchId, type, status, decline),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["matches"] });
    },
  });
}

export function useAcceptMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (matchId: string) => acceptMatch(matchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["matches", "client-inbox"] });
    },
  });
}

export function useDeclineMatch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (matchId: string) => declineMatch(matchId),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["matches", "client-inbox"] });
    },
  });
}

export function useUserPassport(userId: string) {
  const passportQuery = useQuery({
    queryKey: ["passport", userId],
    queryFn: () => getUserPassport(userId),
    enabled: !!userId,
  });

  const badgesQuery = useQuery({
    queryKey: ["passport", "badges"],
    queryFn: getAllBadges,
  });

  const passport = passportQuery.data;
  const allBadges = badgesQuery.data ?? [];

  const paths = passport ? mapPaths(passport.paths) : [];
  const stamps = passport ? mapStamps(passport.stamps) : [];
  const badges = passport ? mapBadges(allBadges, passport.userBadges) : [];

  return {
    passport,
    paths,
    stamps,
    badges,
    isLoading: passportQuery.isLoading || badgesQuery.isLoading,
    isError: passportQuery.isError || badgesQuery.isError,
  };
}
