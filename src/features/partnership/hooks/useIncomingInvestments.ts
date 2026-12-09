import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  acceptInvestment,
  declineInvestment,
  fetchIncomingInvestments,
  withdrawInvestment,
} from "@/shared/api/investments";
import { getApiErrorMessage } from "@/shared/lib/apiError";

const INCOMING_KEY = ["incomingInvestments"] as const;

/**
 * Investments aimed at the viewer's Venues and Events (api#537). A revenue
 * share among them pays nothing until the viewer, as Mayor or Event Owner,
 * accepts it.
 */
export const useIncomingInvestments = (enabled = true) =>
  useQuery({
    queryKey: INCOMING_KEY,
    queryFn: fetchIncomingInvestments,
    enabled,
  });

export const useAcceptInvestment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: acceptInvestment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INCOMING_KEY });
      toast.success("Investment accepted", {
        description: "Its revenue share starts with the next paid booking.",
      });
    },
    onError: (error: unknown) => {
      toast.error(
        getApiErrorMessage(error, "Couldn't accept the investment. Try again."),
      );
    },
  });
};

export const useDeclineInvestment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: declineInvestment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INCOMING_KEY });
      toast.success("Investment declined");
    },
    onError: (error: unknown) => {
      toast.error(
        getApiErrorMessage(
          error,
          "Couldn't decline the investment. Try again.",
        ),
      );
    },
  });
};

export const useWithdrawInvestment = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: withdrawInvestment,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: INCOMING_KEY });
      toast.success("Revenue share withdrawn", {
        description: "It ends in 30 days. The investor has been told.",
      });
    },
    onError: (error: unknown) => {
      toast.error(
        getApiErrorMessage(
          error,
          "Couldn't withdraw the revenue share. Try again.",
        ),
      );
    },
  });
};
