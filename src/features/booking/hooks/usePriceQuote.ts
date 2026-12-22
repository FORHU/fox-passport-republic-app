"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { apiErrorCode, getApiErrorMessage } from "@/shared/lib/apiError";
import type { PriceQuote } from "@/features/booking/api/bookings";

const statusOf = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status ?? 0;

/**
 * The API's price for the choices on a booking page (app#615). The page shows
 * `quote` as it is and works nothing out itself, so it can't differ from what
 * the booking charges.
 *
 * `params` are the choices the price depends on, or null while some are
 * missing. `fetchQuote` asks the API with them, and with a voucher code.
 */
export function usePriceQuote<P extends object, Q extends PriceQuote>(
  kind: "package" | "service" | "asset" | "venue",
  params: P | null,
  fetchQuote: (params: P & { voucherCode?: string }) => Promise<Q>,
) {
  const queryClient = useQueryClient();
  const { user } = useAuthStore();
  // The code the person applied; a discount the API applies by itself is
  // only in the quote.
  const [code, setCode] = useState<string | null>(null);
  const [codeInput, setCodeInput] = useState("");
  const [codeError, setCodeError] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  // The total on screen when the API said it had changed, and for which choices.
  const [old, setOld] = useState<{ total: number; choices: string } | null>(
    null,
  );
  const choices = JSON.stringify([params, code]);

  const optionsFor = (p: P | null, voucherCode: string | null) => ({
    // A discount can be one person's, so each person has their own quotes.
    queryKey: ["price-quote", kind, user?.id ?? null, p, voucherCode] as const,
    queryFn: () =>
      fetchQuote({ ...p!, ...(voucherCode ? { voucherCode } : {}) }),
    staleTime: 0,
    // A refusal (4xx) answers the same again; only a failure is retried.
    retry: (count: number, error: unknown) =>
      count < 1 && !(statusOf(error) >= 400 && statusOf(error) < 500),
  });

  const query = useQuery({
    ...optionsFor(params, code),
    enabled: params !== null,
  });
  // From nothing, so no old price stays on the page while it loads.
  const reload = () =>
    void queryClient.resetQueries({
      queryKey: optionsFor(params, code).queryKey,
      exact: true,
    });

  // The applied code no longer holds for these choices: say so and price
  // without it, rather than leave the page without a price.
  if (code && query.isError && statusOf(query.error) === 400) {
    setCodeError(
      getApiErrorMessage(query.error, "This code can't be used here."),
    );
    setCode(null);
  }

  const quote = params && !query.isError ? (query.data ?? null) : null;

  const applyCode = async () => {
    const wanted = codeInput.trim().toUpperCase();
    if (!wanted || !params) return;
    setChecking(true);
    setCodeError(null);
    try {
      await queryClient.fetchQuery(optionsFor(params, wanted));
      setCode(wanted);
    } catch (error) {
      setCodeError(getApiErrorMessage(error, "Could not apply this code."));
    } finally {
      setChecking(false);
    }
  };

  return {
    /** Today's price for exactly these choices; null until the API answers. */
    quote,
    isLoading: params !== null && !quote && !query.isError,
    error: query.isError
      ? getApiErrorMessage(query.error, "We couldn't work out the price.")
      : null,
    retry: reload,
    /** Set after a booking was refused because the price moved. */
    changedFrom:
      old && quote && old.choices === choices && quote.totalAmount !== old.total
        ? old.total
        : null,
    /**
     * Call with a failed booking. True when the API refused it because the
     * price changed: nothing was booked and the new price is on its way.
     */
    handlePriceChanged: (error: unknown) => {
      if (apiErrorCode(error) !== "PRICE_CHANGED") return false;
      if (quote) setOld({ total: quote.totalAmount, choices });
      reload();
      return true;
    },
    voucher: {
      input: codeInput,
      setInput: (text: string) => {
        setCodeInput(text);
        setCodeError(null);
      },
      apply: applyCode,
      checking,
      error: codeError,
      /** The applied code, to send with the booking. */
      code,
      remove: () => {
        setCode(null);
        setCodeInput("");
        setCodeError(null);
      },
    },
  };
}

export type PriceQuoteState = ReturnType<typeof usePriceQuote>;
