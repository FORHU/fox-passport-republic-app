"use client";

import { AlertCircle, CheckCircle2, UploadCloud } from "lucide-react";

export type PostingState = "uploading" | "posting" | "posted" | "failed";

export interface PostingProgressProps {
  state: PostingState;
  /** 0 to 1, or null while there is nothing to measure (a text-only post). */
  progress: number | null;
  /** What a failure says; a post's failure by default. */
  failedLabel?: string;
}

/** The share of a post's progress its files' upload can fill: the rest waits
 * for the server's answer, so the bar is never full before the post is up.
 * Same as mobile's `_uploadShare` (mobile#497). */
export const UPLOAD_SHARE = 0.95;

export const POST_FAILED_LABEL = "We couldn't post that. Try again.";

function labelFor(
  state: PostingState,
  percent: number | null,
  failedLabel: string,
): string {
  switch (state) {
    case "failed":
      return failedLabel;
    case "posted":
      return "Posted.";
    case "uploading":
      return percent === null ? "Uploading…" : `Uploading… ${percent}%`;
    case "posting":
      return percent === null ? "Posting…" : `Posting… ${percent}%`;
  }
}

/**
 * "Posting" with a bar that fills as the post's files upload, full and
 * "Posted." once it is up, or that it failed. Web parity with mobile#497.
 */
export function PostingProgress({
  state,
  progress,
  failedLabel = POST_FAILED_LABEL,
}: PostingProgressProps) {
  const failed = state === "failed";
  const posted = state === "posted";
  const value = posted ? 1 : progress;
  const percent =
    value === null ? null : Math.round(Math.min(1, Math.max(0, value)) * 100);
  const label = labelFor(state, percent, failedLabel);
  const Icon = failed ? AlertCircle : posted ? CheckCircle2 : UploadCloud;

  return (
    <div
      data-testid="posting-progress"
      data-state={state}
      className={`mt-2.5 rounded-xl border bg-zinc-800/40 p-3 ${
        failed ? "border-rose-500/60" : "border-zinc-700/60"
      }`}
    >
      <div className="flex items-center gap-2">
        <Icon
          aria-hidden
          className={`h-4 w-4 shrink-0 ${failed ? "text-rose-400" : "text-lime-400"}`}
          strokeWidth={2}
        />
        <p
          aria-live="polite"
          className={`text-xs font-semibold ${failed ? "text-rose-400" : "text-white"}`}
        >
          {label}
        </p>
      </div>
      {!failed && (
        <div
          role="progressbar"
          aria-label={state === "uploading" ? "Uploading" : "Posting"}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={percent ?? undefined}
          className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-zinc-700/60"
        >
          {percent === null ? (
            <div className="h-full w-1/3 rounded-full bg-lime-400 animate-pulse motion-reduce:animate-none" />
          ) : (
            <div
              className="h-full rounded-full bg-lime-400 transition-[width] duration-200 ease-out motion-reduce:transition-none"
              style={{ width: `${percent}%` }}
            />
          )}
        </div>
      )}
    </div>
  );
}
