"use client";

import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { apiErrorCode, getApiErrorMessage } from "@/shared/lib/apiError";
import {
  previewBookingChange,
  type BookingChange,
} from "@/features/booking/api/bookings";

/** Long enough for a few taps on + to ask once. */
const WAIT_MS = 300;

/**
 * The API's price for a booking change (app#624), or null [change] while
 * nothing is changed. The form shows `quote` as it is and works nothing out.
 */
export function useBookingChangePrice(change: BookingChange | null) {
  const queryClient = useQueryClient();
  const wanted = JSON.stringify(change);
  const [asked, setAsked] = useState(wanted);
  useEffect(() => {
    const timer = setTimeout(() => setAsked(wanted), WAIT_MS);
    return () => clearTimeout(timer);
  }, [wanted]);

  // The difference on screen when the API said it had moved.
  const [old, setOld] = useState<{ delta: number; change: string } | null>(
    null,
  );
  const settled = asked === wanted;
  const queryKey = ["booking-change-price", asked];
  const query = useQuery({
    queryKey,
    queryFn: () => previewBookingChange(JSON.parse(asked) as BookingChange),
    enabled: change !== null && settled,
    staleTime: 0,
    gcTime: 0,
    // A refusal answers the same again.
    retry: false,
  });
  const quote =
    change && settled && !query.isError && !query.isFetching
      ? (query.data ?? null)
      : null;

  return {
    /** Today's price for exactly this change; null until the API answers. */
    quote,
    isLoading: change !== null && (!settled || query.isFetching),
    error:
      change && settled && query.isError && !query.isFetching
        ? getApiErrorMessage(
            query.error,
            "We couldn't work out the price. Try again.",
          )
        : null,
    retry: () => void query.refetch(),
    /** Set after a request was refused because the price moved. */
    changedFrom:
      old && quote && old.change === wanted && quote.priceDelta !== old.delta
        ? old.delta
        : null,
    /** True when the API refused the request because the price moved: asks for the new one. */
    handlePriceChanged: (error: unknown) => {
      if (apiErrorCode(error) !== "PRICE_CHANGED") return false;
      if (quote) setOld({ delta: quote.priceDelta, change: wanted });
      void queryClient.invalidateQueries({ queryKey, exact: true });
      return true;
    },
  };
}
