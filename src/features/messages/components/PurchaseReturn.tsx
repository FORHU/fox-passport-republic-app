"use client";

import { useEffect } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";

/** Back from Stripe: says what happened and reloads the balances (api#659). */
export function PurchaseReturn() {
  const purchase = useSearchParams().get("purchase");
  const router = useRouter();
  const queryClient = useQueryClient();

  useEffect(() => {
    if (!purchase) return;
    // One id, so a second run of this effect doesn't show a second toast.
    const id = `purchase:${purchase}`;
    if (purchase === "cancelled") {
      toast.info("Payment cancelled. Nothing was charged.", { id });
    } else {
      toast.success("Payment received. It can take a moment to show.", { id });
      const refresh = () => {
        queryClient.invalidateQueries({ queryKey: ["voice"] });
        queryClient.invalidateQueries({ queryKey: ["conversations"] });
      };
      refresh();
      // The API credits it when Stripe's webhook arrives, which can lag.
      setTimeout(refresh, 5000);
    }
    router.replace("/messages");
  }, [purchase, router, queryClient]);

  return null;
}
