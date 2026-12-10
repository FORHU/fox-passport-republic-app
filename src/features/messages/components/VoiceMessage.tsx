"use client";

import { Pause, Play } from "lucide-react";
import { useRef, useState } from "react";

// The same bars for every clip: they show progress, not the sound itself.
const BARS = [8, 14, 22, 12, 18, 26, 16, 10, 20, 24, 14, 8, 18, 22, 12, 16, 10];

export const clock = (seconds: number) => {
  const s = Number.isFinite(seconds) ? Math.max(0, Math.round(seconds)) : 0;
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

/** A voice message the API stores as .m4a (api#645). */
export const isVoiceUrl = (url: string) =>
  url.split("?")[0].toLowerCase().endsWith(".m4a");

export function VoiceMessage({
  url,
  isMine,
  from,
}: {
  url: string;
  isMine: boolean;
  from: string;
}) {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [at, setAt] = useState(0);

  const toggle = () => {
    const el = audio.current;
    if (!el) return;
    if (playing) el.pause();
    else void el.play();
  };
  const played = duration ? Math.round((at / duration) * BARS.length) : 0;

  return (
    <div
      className={`flex items-center gap-2.5 rounded-2xl py-1.5 pl-1.5 pr-3 ${
        isMine
          ? "bg-accent text-black rounded-br-sm"
          : "bg-white/10 text-white rounded-bl-sm"
      }`}
    >
      <audio
        ref={audio}
        src={url}
        preload="metadata"
        onLoadedMetadata={(e) => setDuration(e.currentTarget.duration)}
        onTimeUpdate={(e) => setAt(e.currentTarget.currentTime)}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setAt(0);
        }}
      />
      <button
        type="button"
        onClick={toggle}
        aria-label={`${playing ? "Pause" : "Play"} voice message from ${from}`}
        className={`flex h-9 w-9 shrink-0 cursor-pointer items-center justify-center rounded-full ${
          isMine ? "bg-black text-accent" : "bg-accent text-black"
        }`}
      >
        {playing ? (
          <Pause className="h-4 w-4 fill-current" />
        ) : (
          <Play className="h-4 w-4 fill-current" />
        )}
      </button>
      <div aria-hidden className="flex h-7 items-center gap-0.5">
        {BARS.map((height, i) => (
          <span
            key={i}
            style={{ height }}
            className={`w-[3px] rounded-full bg-current ${i < played ? "" : "opacity-30"}`}
          />
        ))}
      </div>
      <span className="min-w-8 text-[11px] font-bold tabular-nums">
        {clock(playing || at ? at : duration)}
      </span>
    </div>
  );
}
