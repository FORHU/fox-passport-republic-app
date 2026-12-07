"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  blockMyDays,
  fetchMyUnavailability,
  unblockMyDays,
} from "@/features/availability/api/unavailability";

export const MY_UNAVAILABILITY_KEY = ["my-unavailability"] as const;

/** My days off, and blocking/unblocking them. */
export function useMyUnavailability(enabled = true) {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: MY_UNAVAILABILITY_KEY,
    queryFn: fetchMyUnavailability,
    enabled,
  });

  // A change moves my own list, every booking calendar that shows me, and
  // the creator calendar.
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: MY_UNAVAILABILITY_KEY });
    void queryClient.invalidateQueries({ queryKey: ["availability"] });
    void queryClient.invalidateQueries({ queryKey: ["calendar"] });
  };

  const block = useMutation({ mutationFn: blockMyDays, onSuccess: refresh });
  const unblock = useMutation({
    mutationFn: unblockMyDays,
    onSuccess: refresh,
  });

  return { ...query, block, unblock };
}
