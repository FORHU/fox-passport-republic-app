"use client";

import { useEffect } from "react";
import { createPortal } from "react-dom";
import { X } from "lucide-react";
import {
  useBuyVoice,
  useVoiceBalance,
  useVoicePurchases,
  useVoiceShop,
} from "../hooks/useVoice";
import type { VoicePurchase } from "../api/voice";

const peso = (n: number) => `₱${n.toLocaleString("en-PH")}`;

function describe(p: VoicePurchase) {
  const got =
    p.kind === "token_pack" ? `${p.tokens} Tokens` : `${p.messages} messages`;
  const paid =
    p.method === "tokens"
      ? `${p.boughtTokensSpent + p.earnedTokensSpent} Tokens`
      : peso(p.pricePhp ?? 0);
  return `${got} for ${paid}`;
}

const row =
  "flex items-center justify-between gap-3 rounded-xl bg-zinc-900 px-3 py-2";
const price =
  "h-8 rounded-lg px-3 text-xs font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
const heading = "text-[10px] font-black uppercase tracking-wide text-zinc-500";

/** Voice packages and Token top-ups (api#659). */
export function VoiceShopModal({ onClose }: { onClose: () => void }) {
  const shop = useVoiceShop();
  const balance = useVoiceBalance();
  const purchases = useVoicePurchases();
  const buy = useBuyVoice();

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const tokens = balance.data
    ? balance.data.tokens.earned + balance.data.tokens.bought
    : 0;

  return createPortal(
    <div
      className="fixed inset-0 z-[200] flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Voice messages"
        className="flex max-h-[85vh] w-full max-w-sm flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-950 shadow-2xl"
      >
        <div className="flex items-center justify-between border-b border-zinc-800/80 px-4 py-3">
          <h2 className="text-sm font-bold text-white">Voice messages</h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="flex h-8 w-8 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-800 hover:text-white transition-colors cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex flex-col gap-5 overflow-y-auto p-4">
          {balance.data && (
            <p className="text-xs text-zinc-300">
              You have <b>{balance.data.remaining}</b> messages and{" "}
              <b>{tokens}</b> Tokens.
            </p>
          )}

          {shop.isLoading && <p className="text-xs text-zinc-500">Loading…</p>}
          {shop.isError && (
            <p className="text-xs text-red-400">Could not load the packages.</p>
          )}
          {shop.data?.packages.length === 0 && (
            <p className="text-xs text-zinc-400">
              This isn&apos;t on sale yet.
            </p>
          )}

          {!!shop.data?.packages.length && (
            <section className="flex flex-col gap-2">
              <h3 className={heading}>Packages</h3>
              {shop.data.packages.map((p) => (
                <div key={p.id} className={row}>
                  <span className="text-xs font-bold text-white">
                    {p.messages} messages
                  </span>
                  <div className="flex gap-1.5">
                    <button
                      type="button"
                      className={`${price} bg-zinc-800 text-zinc-200 hover:bg-zinc-700`}
                      disabled={buy.isPending || tokens < p.priceTokens}
                      onClick={() =>
                        buy.mutate({
                          item: "package",
                          id: p.id,
                          method: "tokens",
                        })
                      }
                    >
                      {p.priceTokens} Tokens
                    </button>
                    {shop.data.money && (
                      <button
                        type="button"
                        className={`${price} bg-accent text-black hover:opacity-90`}
                        disabled={buy.isPending}
                        onClick={() =>
                          buy.mutate({
                            item: "package",
                            id: p.id,
                            method: "card",
                          })
                        }
                      >
                        {peso(p.pricePhp)}
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </section>
          )}

          {!!shop.data?.tokenPacks.length && (
            <section className="flex flex-col gap-2">
              <h3 className={heading}>Top up Tokens</h3>
              {shop.data.tokenPacks.map((p) => (
                <div key={p.id} className={row}>
                  <span className="text-xs font-bold text-white">
                    {p.tokens} Tokens
                  </span>
                  <button
                    type="button"
                    className={`${price} bg-accent text-black hover:opacity-90`}
                    disabled={buy.isPending}
                    onClick={() => buy.mutate({ item: "tokens", id: p.id })}
                  >
                    {peso(p.pricePhp)}
                  </button>
                </div>
              ))}
              <p className="text-[11px] text-zinc-500">
                Bought Tokens buy voice messages only.
              </p>
            </section>
          )}

          {shop.data?.money && (
            <p className="text-[11px] text-zinc-500">
              Payments aren&apos;t refunded, except for a failed or double
              charge.
            </p>
          )}

          {!!purchases.data?.length && (
            <section className="flex flex-col gap-1.5">
              <h3 className={heading}>Your purchases</h3>
              {purchases.data.map((p) => (
                <p
                  key={p.id}
                  className="flex justify-between gap-3 text-[11px] text-zinc-400"
                >
                  <span>{describe(p)}</span>
                  {p.completedAt && (
                    <time dateTime={p.completedAt}>
                      {new Date(p.completedAt).toLocaleDateString("en-PH")}
                    </time>
                  )}
                </p>
              ))}
            </section>
          )}
        </div>
      </div>
    </div>,
    document.body,
  );
}
