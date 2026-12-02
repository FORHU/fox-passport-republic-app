import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import {
  closeFundingRequest,
  createFundingRequest,
  fetchMyFundingRequests,
  fetchMyUpcomingEvents,
  fetchOpenFundingRequests,
} from "../api/fundingRequests";

const KEY = ["fundingRequests"] as const;

/** The board every Investor sees. */
export const useOpenFundingRequests = (enabled: boolean) =>
  useQuery({
    queryKey: [...KEY, "open"],
    queryFn: fetchOpenFundingRequests,
    enabled,
  });

/** The Event Foxer's own requests. */
export const useMyFundingRequests = (enabled: boolean) =>
  useQuery({
    queryKey: [...KEY, "mine"],
    queryFn: fetchMyFundingRequests,
    enabled,
  });

/** The Event Foxer's upcoming Events, to pick one to ask for. */
export const useMyUpcomingEvents = (organizerId: string | undefined) =>
  useQuery({
    queryKey: ["myUpcomingEvents", organizerId],
    queryFn: () => fetchMyUpcomingEvents(organizerId!),
    enabled: !!organizerId,
  });

export const useCreateFundingRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: createFundingRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast.success("Funding request posted", {
        description: "Every Investor can see it and answer with a proposal.",
      });
    },
    onError: (error: unknown) => {
      toast.error(
        getApiErrorMessage(error, "Couldn't post the request. Try again."),
      );
    },
  });
};

export const useCloseFundingRequest = () => {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: closeFundingRequest,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: KEY });
      toast.success("Funding request closed");
    },
    onError: (error: unknown) => {
      toast.error(
        getApiErrorMessage(error, "Couldn't close the request. Try again."),
      );
    },
  });
};
