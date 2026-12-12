import { useRef } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  buyTokenPack,
  buyVoicePackage,
  getVoiceBalance,
  getVoicePurchases,
  getVoiceShop,
  setVoicePayer,
  type VoicePayerAction,
} from "../api/voice";

type ApiError = { response?: { data?: { message?: string } } };

export const useVoiceBalance = () =>
  useQuery({ queryKey: ["voice", "balance"], queryFn: getVoiceBalance });

export const useVoiceShop = () =>
  useQuery({ queryKey: ["voice", "shop"], queryFn: getVoiceShop });

export const useVoicePurchases = () =>
  useQuery({ queryKey: ["voice", "purchases"], queryFn: getVoicePurchases });

export function useSetVoicePayer() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({
      conversationId,
      action,
    }: {
      conversationId: string;
      action: VoicePayerAction;
    }) => setVoicePayer(conversationId, action),
    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (error: ApiError) => {
      toast.error(
        error.response?.data?.message || "Could not change who pays.",
      );
    },
  });
}

export type VoiceOrder =
  | { item: "package"; id: string; method: "tokens" | "card" }
  | { item: "tokens"; id: string };

export function useBuyVoice() {
  const queryClient = useQueryClient();
  // The same key until the purchase goes through, so a retry never buys twice.
  const keys = useRef(new Map<string, string>());
  const orderId = (o: VoiceOrder) =>
    `${o.item}:${o.id}:${o.item === "package" ? o.method : "card"}`;

  return useMutation({
    mutationFn: (order: VoiceOrder) => {
      const id = orderId(order);
      const key = keys.current.get(id) ?? crypto.randomUUID();
      keys.current.set(id, key);
      return order.item === "package"
        ? buyVoicePackage(order.id, order.method, key)
        : buyTokenPack(order.id, key);
    },
    onSuccess: (receipt, order) => {
      if (receipt.checkoutUrl) {
        window.location.assign(receipt.checkoutUrl);
        return;
      }
      keys.current.delete(orderId(order));
      if (receipt.status === "expired") {
        toast.error("That payment expired. Try again.");
        return;
      }
      toast.success(`${receipt.messages} voice messages added.`);
      queryClient.invalidateQueries({ queryKey: ["voice"] });
      queryClient.invalidateQueries({ queryKey: ["conversations"] });
    },
    onError: (error: ApiError) => {
      toast.error(
        error.response?.data?.message || "Could not complete this purchase.",
      );
    },
  });
}
