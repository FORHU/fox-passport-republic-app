"use client";

import { Loader2, Mic, Send } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { clock } from "./VoiceMessage";

/** The API's limit (api#645). */
export const VOICE_MAX_SECONDS = 120;

/**
 * Tap to record, then Cancel or Send. Tapping rather than holding, which not
 * everyone can do. Recording stops by itself at the limit.
 */
export function VoiceRecorder({
  onSend,
  sending,
  disabled,
}: {
  onSend: (clip: Blob) => void;
  sending: boolean;
  disabled?: boolean;
}) {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const recorder = useRef<MediaRecorder | null>(null);
  const chunks = useRef<Blob[]>([]);
  const keep = useRef(false);

  const stop = (send: boolean) => {
    keep.current = send;
    if (recorder.current?.state === "recording") recorder.current.stop();
    setRecording(false);
  };

  const start = async () => {
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch {
      toast.error("Allow the microphone to record a voice message.");
      return;
    }
    const next = new MediaRecorder(stream);
    chunks.current = [];
    keep.current = false;
    next.ondataavailable = (e) => chunks.current.push(e.data);
    next.onstop = () => {
      stream.getTracks().forEach((track) => track.stop());
      if (keep.current) {
        onSend(new Blob(chunks.current, { type: next.mimeType }));
      }
    };
    next.start();
    recorder.current = next;
    setSeconds(0);
    setRecording(true);
  };

  useEffect(() => {
    if (!recording) return;
    const timer = setInterval(() => setSeconds((s) => s + 1), 1000);
    return () => clearInterval(timer);
  }, [recording]);

  useEffect(() => {
    if (recording && seconds >= VOICE_MAX_SECONDS) stop(true);
  }, [recording, seconds]);

  // Closing the chat drops the clip and lets go of the microphone.
  useEffect(
    () => () => {
      keep.current = false;
      if (recorder.current?.state === "recording") recorder.current.stop();
    },
    [],
  );

  if (recording) {
    return (
      <div className="flex items-center justify-between gap-3">
        <button
          type="button"
          onClick={() => stop(false)}
          className="h-10 cursor-pointer rounded-full border border-white/15 px-4 text-xs font-bold text-white hover:bg-white/5"
        >
          Cancel
        </button>
        <p role="status" className="flex items-center gap-2 text-sm text-white">
          <span
            aria-hidden
            className="h-2.5 w-2.5 animate-pulse rounded-full bg-red-400"
          />
          <span className="font-bold tabular-nums">{clock(seconds)}</span>
          <span className="text-white/40">/ {clock(VOICE_MAX_SECONDS)}</span>
        </p>
        <button
          type="button"
          onClick={() => stop(true)}
          aria-label="Send voice message"
          className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-full bg-accent text-black"
        >
          <Send className="h-5 w-5" />
        </button>
      </div>
    );
  }

  return (
    <div className="flex flex-col items-center gap-1">
      <button
        type="button"
        onClick={start}
        disabled={disabled || sending}
        aria-label="Record a voice message"
        className="flex h-12 w-12 cursor-pointer items-center justify-center rounded-full bg-accent text-black disabled:cursor-not-allowed disabled:opacity-40"
      >
        {sending ? (
          <Loader2 className="h-5 w-5 animate-spin" />
        ) : (
          <Mic className="h-5 w-5" />
        )}
      </button>
      <p className="text-[11px] font-bold text-white">
        {sending ? "Sending…" : "Tap to record"}
      </p>
    </div>
  );
}
