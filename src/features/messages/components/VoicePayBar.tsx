"use client";

import { useState } from "react";
import type { VoiceState } from "../types";
import { useSetVoicePayer } from "../hooks/useVoice";
import type { VoicePayerAction } from "../api/voice";
import { VoiceShopModal } from "./VoiceShopModal";

const messagesLeft = (n: number) =>
  `${n} voice ${n === 1 ? "message" : "messages"} left`;

function status(voice: VoiceState, otherName: string) {
  if (voice.payerIsMe) {
    if (voice.stopped) return "You stopped paying for this chat.";
    return messagesLeft(voice.remaining ?? 0);
  }
  switch (voice.reason) {
    case "VOICE_WAIT_FOR_PAYER":
      return `${otherName} is paying. You can reply after their first message.`;
    case "VOICE_PAYER_STOPPED":
      return `${otherName} stopped paying for this chat.`;
    case "VOICE_EMPTY":
      return `${otherName} has no messages left.`;
    default:
      return `${otherName} is paying for this chat.`;
  }
}

const button =
  "h-7 rounded-lg px-2.5 text-[11px] font-bold transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed";
const quiet = `${button} bg-white/10 text-white/70 hover:bg-white/15 hover:text-white`;
const loud = `${button} bg-accent text-black hover:opacity-90`;

/** Above the record button of a paid private chat (api#658). */
export function VoicePayBar({
  conversationId,
  voice,
  otherName,
}: {
  conversationId: string;
  voice: VoiceState;
  otherName: string;
}) {
  const [shopOpen, setShopOpen] = useState(false);
  const setPayer = useSetVoicePayer();
  const act = (action: VoicePayerAction) =>
    setPayer.mutate({ conversationId, action });

  // Taking over needs messages of your own, so offer them first.
  const needsOwn =
    !voice.payerIsMe &&
    !voice.canTakeOver &&
    (voice.stopped || voice.reason === "VOICE_EMPTY");

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-white/5 px-2.5 py-1.5">
      <p aria-live="polite" className="text-[11px] text-white/60">
        {status(voice, otherName)}
      </p>
      <div className="flex gap-1.5">
        {voice.payerIsMe && (
          <>
            <button
              type="button"
              className={quiet}
              disabled={setPayer.isPending}
              onClick={() => act(voice.stopped ? "resume" : "stop")}
            >
              {voice.stopped ? "Resume paying" : "Stop paying"}
            </button>
            <button
              type="button"
              className={voice.remaining ? quiet : loud}
              onClick={() => setShopOpen(true)}
            >
              Get more
            </button>
          </>
        )}
        {voice.canTakeOver && (
          <button
            type="button"
            className={loud}
            disabled={setPayer.isPending}
            onClick={() => act("take")}
          >
            Pay instead
          </button>
        )}
        {needsOwn && (
          <button
            type="button"
            className={loud}
            onClick={() => setShopOpen(true)}
          >
            Get messages
          </button>
        )}
      </div>
      {shopOpen && <VoiceShopModal onClose={() => setShopOpen(false)} />}
    </div>
  );
}
