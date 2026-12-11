import api from "@/shared/lib/axios";
import type { VoiceState } from "../types";

export type VoicePayerAction = "stop" | "resume" | "take";

export interface VoiceBalance {
  /** Voice messages left. */
  remaining: number;
  /** Earned Tokens, and ones bought with money (voice messages only). */
  tokens: { earned: number; bought: number };
}

export interface VoicePackage {
  id: string;
  messages: number;
  pricePhp: number;
  priceTokens: number;
}

export interface TokenPack {
  id: string;
  tokens: number;
  pricePhp: number;
}

export interface VoiceShop {
  /** Whether anything is sold for money yet. */
  money: boolean;
  packages: VoicePackage[];
  tokenPacks: TokenPack[];
}

export interface VoiceReceipt {
  id: string;
  status: "pending" | "completed" | "expired";
  messages: number;
  tokens: number;
  checkoutUrl: string | null;
}

export interface VoicePurchase {
  id: string;
  kind: "voice_package" | "token_pack";
  method: "tokens" | "card";
  messages: number;
  tokens: number;
  pricePhp: number | null;
  boughtTokensSpent: number;
  earnedTokensSpent: number;
  completedAt: string | null;
}

export const getVoiceBalance = async (): Promise<VoiceBalance> =>
  (await api.get("/voice/balance")).data.data;

export const getVoiceShop = async (): Promise<VoiceShop> =>
  (await api.get("/voice/shop")).data.data;

export const getVoicePurchases = async (): Promise<VoicePurchase[]> =>
  (await api.get("/voice/purchases")).data.data ?? [];

const buy = async (
  path: string,
  body: object,
  key: string,
): Promise<VoiceReceipt> =>
  (await api.post(path, body, { headers: { "Idempotency-Key": key } })).data
    .data;

export const buyVoicePackage = (
  id: string,
  method: "tokens" | "card",
  key: string,
) => buy(`/voice/packages/${id}/buy`, { method }, key);

export const buyTokenPack = (id: string, key: string) =>
  buy(`/voice/token-packs/${id}/buy`, {}, key);

export const setVoicePayer = async (
  conversationId: string,
  action: VoicePayerAction,
): Promise<VoiceState> =>
  (await api.post(`/conversations/${conversationId}/voice-payer`, { action }))
    .data.data;
