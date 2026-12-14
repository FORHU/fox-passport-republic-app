"use client";

import { useBuyVoice, useVoiceBalance, useVoiceShop } from "../hooks/useVoice";

/** Voice messages left at or below this count read as running low. */
export const VOICE_LOW = 5;

const peso = (n: number) => `₱${n.toLocaleString("en-PH")}`;
const button =
  "h-7 rounded-lg px-2.5 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";

/**
 * In a paid private chat (api#658): the citizen's own voice messages left and
 * the packages that add more, so they see when to buy (app#563). Shown
 * whoever pays for the chat.
 */
export function VoiceWallet() {
  const balance = useVoiceBalance();
  const shop = useVoiceShop();
  const buy = useBuyVoice();

  // Nothing while loading or on failure: the chat works without it.
  if (!balance.data) return null;

  const { remaining } = balance.data;
  const tokens = balance.data.tokens.earned + balance.data.tokens.bought;
  const empty = remaining === 0;
  const low = remaining <= VOICE_LOW;
  const tone = empty
    ? "border-red-500/50 text-red-400"
    : low
      ? "border-amber-500/50 text-amber-400"
      : "border-transparent text-white";
  const packages = shop.data?.packages ?? [];

  return (
    <div
      className={`flex flex-col gap-2 rounded-lg border bg-white/5 px-2.5 py-2 ${tone}`}
    >
      <div>
        <p aria-live="polite" className="text-xs font-bold">
          You have {remaining} voice {remaining === 1 ? "message" : "messages"}{" "}
          left
        </p>
        {empty && (
          <p className="text-[11px] text-white/70">
            You&apos;re out of voice messages. Get a package to keep talking.
          </p>
        )}
        {!empty && low && (
          <p className="text-[11px] text-white/70">
            Running low. Get a package to keep talking.
          </p>
        )}
      </div>
      {packages.length > 0 && (
        <ul className="flex flex-wrap gap-2">
          {packages.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-1.5 rounded-lg bg-white/5 px-2 py-1"
            >
              <span className="text-[11px] font-bold text-white">
                {p.messages} messages
              </span>
              <button
                type="button"
                className={`${button} bg-white/10 text-white/80 hover:bg-white/15`}
                disabled={buy.isPending || tokens < p.priceTokens}
                onClick={() =>
                  buy.mutate({ item: "package", id: p.id, method: "tokens" })
                }
              >
                {p.priceTokens} Tokens
              </button>
              {shop.data?.money && (
                <button
                  type="button"
                  className={`${button} bg-accent text-black hover:opacity-90`}
                  disabled={buy.isPending}
                  onClick={() =>
                    buy.mutate({ item: "package", id: p.id, method: "card" })
                  }
                >
                  {peso(p.pricePhp)}
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
