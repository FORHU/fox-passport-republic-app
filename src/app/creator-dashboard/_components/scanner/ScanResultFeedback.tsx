"use client";

import React from "react";
import { ScanErrorKind, ScanResult, ScanState } from "./types";

/** Title for each kind of failure; the message under it says the detail. */
const ERROR_TITLE: Record<ScanErrorKind, string> = {
  read: "Couldn't read that code",
  camera: "Camera unavailable",
  network: "No connection",
  checkin: "Check-In Failed",
};

interface ScanResultFeedbackProps {
  scanState: ScanState;
  lastResult: ScanResult | null;
  onReset: () => void;
  /** The door picked one of the person's events. */
  onChooseEvent: (eventId: string) => void;
  /** A guest who said no has changed their mind. */
  onConfirmChangedMind: () => void;
  /** After a network failure: send the same code again. */
  onRetry?: () => void;
  /** After a camera failure: scan an uploaded screenshot instead. */
  onUseUpload?: () => void;
  isProcessing?: boolean;
}

/**
 * Who was scanned: their photo (or initial) beside their name, so the door can
 * see the face matches the person in front of them. Gestalt: photo and name
 * sit together (proximity) as one figure; the colour of the ring above says
 * the outcome (similarity with the green, amber and red used for each state).
 */
function Person({ result }: { result: ScanResult | null }) {
  const name = result?.personName;
  if (!name) return null;
  return (
    <div className="flex items-center justify-center gap-3">
      {result?.personPhoto ? (
        <img
          src={result.personPhoto}
          alt=""
          width={44}
          height={44}
          referrerPolicy="no-referrer"
          className="h-11 w-11 rounded-full border border-white/10 object-cover"
        />
      ) : (
        <span
          aria-hidden="true"
          className="flex h-11 w-11 items-center justify-center rounded-full bg-white/10 font-display text-lg font-bold"
        >
          {name.charAt(0).toUpperCase()}
        </span>
      )}
      <div className="text-left">
        <p className="font-display text-base font-bold text-white">{name}</p>
        {result?.eventName && (
          <p className="text-xs text-white/50">{result.eventName}</p>
        )}
      </div>
    </div>
  );
}

export function ScanResultFeedback({
  scanState,
  lastResult,
  onReset,
  onChooseEvent,
  onConfirmChangedMind,
  onRetry,
  onUseUpload,
  isProcessing = false,
}: ScanResultFeedbackProps) {
  if (scanState === "success") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center animate-in fade-in zoom-in-95">
        <div className="h-20 w-20 rounded-full bg-emerald-500/10 border-2 border-emerald-500/30 flex items-center justify-center">
          <span className="material-symbols-outlined text-emerald-400 text-5xl">
            check_circle
          </span>
        </div>
        <div className="flex flex-col items-center gap-3">
          <p className="text-emerald-400 font-black text-lg">
            {lastResult?.message || "Check-In Verified!"}
          </p>
          <Person result={lastResult} />
        </div>
        <button
          onClick={onReset}
          className="px-8 py-3 rounded-full bg-accent text-black font-black text-xs hover:bg-accent-hover transition-all flex items-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">
            how_to_reg
          </span>
          Scan Next Guest
        </button>
      </div>
    );
  }

  if (scanState === "already_checked_in") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center animate-in fade-in zoom-in-95">
        <div className="h-20 w-20 rounded-full bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center">
          <span className="material-symbols-outlined text-amber-400 text-5xl">
            warning
          </span>
        </div>
        <p className="text-amber-400 font-black text-lg">
          {lastResult?.message || "Already Checked In"}
        </p>
        <button
          onClick={onReset}
          className="px-8 py-3 rounded-full border border-white/20 text-white font-bold text-xs hover:bg-white/10 transition-all flex items-center gap-2 cursor-pointer"
        >
          <span className="material-symbols-outlined text-[16px]">refresh</span>
          Scan Another Guest
        </button>
      </div>
    );
  }

  if (scanState === "choose") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center animate-in fade-in zoom-in-95">
        <Person result={lastResult} />
        <p className="text-white font-black text-lg">Which event?</p>
        <p className="text-white/50 text-xs max-w-xs">
          {lastResult?.personName ?? "This person"} is on more than one event
          right now.
        </p>
        <div className="flex w-full flex-col gap-2">
          {lastResult?.choices?.map((choice) => (
            <button
              key={choice.eventId}
              disabled={isProcessing}
              onClick={() => onChooseEvent(choice.eventId)}
              className="w-full rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-sm font-bold text-white hover:bg-white/10 transition-all disabled:opacity-50 cursor-pointer"
            >
              {choice.eventName || "Event"}
            </button>
          ))}
        </div>
        <button
          onClick={onReset}
          className="text-xs font-semibold text-white/50 hover:text-white cursor-pointer"
        >
          Cancel
        </button>
      </div>
    );
  }

  if (scanState === "declined") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center animate-in fade-in zoom-in-95">
        <div className="h-20 w-20 rounded-full bg-amber-500/10 border-2 border-amber-500/30 flex items-center justify-center">
          <span className="material-symbols-outlined text-amber-400 text-5xl">
            front_hand
          </span>
        </div>
        <Person result={lastResult} />
        <div>
          <p className="text-amber-400 font-black text-lg mb-1">
            {lastResult?.personName ?? "This guest"} said no to this invitation
          </p>
          <p className="text-white/50 text-xs max-w-xs">
            Ask if they have changed their mind. If they say yes, the invitation
            is accepted and they are checked in.
          </p>
        </div>
        <div className="flex w-full flex-col gap-2">
          <button
            disabled={isProcessing}
            onClick={onConfirmChangedMind}
            className="w-full px-8 py-3 rounded-full bg-accent text-black font-black text-xs hover:bg-accent-hover transition-all disabled:opacity-50 cursor-pointer"
          >
            Yes, check them in
          </button>
          <button
            disabled={isProcessing}
            onClick={onReset}
            className="w-full px-8 py-3 rounded-full border border-white/20 text-white font-bold text-xs hover:bg-white/10 transition-all disabled:opacity-50 cursor-pointer"
          >
            Not now
          </button>
        </div>
      </div>
    );
  }

  if (scanState === "error") {
    return (
      <div className="flex flex-col items-center gap-4 py-6 text-center animate-in fade-in zoom-in-95">
        <div className="h-20 w-20 rounded-full bg-rose-500/10 border-2 border-rose-500/30 flex items-center justify-center">
          <span className="material-symbols-outlined text-rose-400 text-5xl">
            cancel
          </span>
        </div>
        <div>
          <p className="text-rose-400 font-black text-lg mb-1">
            {ERROR_TITLE[lastResult?.errorKind ?? "checkin"]}
          </p>
          <p className="text-white/50 text-xs max-w-xs">
            {lastResult?.message || "This person could not be checked in."}
          </p>
        </div>
        <div className="flex flex-wrap justify-center gap-3">
          {lastResult?.errorKind === "network" && onRetry ? (
            <>
              <button
                type="button"
                onClick={onRetry}
                disabled={isProcessing}
                className="px-8 py-3 rounded-full bg-accent text-black font-black text-xs hover:bg-accent-hover transition-all flex items-center gap-2 shadow-md cursor-pointer disabled:opacity-60"
              >
                <span aria-hidden className="material-symbols-outlined text-[16px]">refresh</span>
                {isProcessing ? "Trying again…" : "Try again"}
              </button>
              <button
                type="button"
                onClick={onReset}
                className="px-6 py-3 rounded-full border border-white/20 text-white font-bold text-xs hover:bg-white/10 transition-all cursor-pointer"
              >
                Scan someone else
              </button>
            </>
          ) : lastResult?.errorKind === "camera" && onUseUpload ? (
            <>
              <button
                type="button"
                onClick={onUseUpload}
                className="px-8 py-3 rounded-full bg-accent text-black font-black text-xs hover:bg-accent-hover transition-all flex items-center gap-2 shadow-md cursor-pointer"
              >
                <span aria-hidden className="material-symbols-outlined text-[16px]">upload</span>
                Upload a screenshot instead
              </button>
              <button
                type="button"
                onClick={onReset}
                className="px-6 py-3 rounded-full border border-white/20 text-white font-bold text-xs hover:bg-white/10 transition-all cursor-pointer"
              >
                Try the camera again
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onReset}
              className="px-8 py-3 rounded-full bg-accent text-black font-black text-xs hover:bg-accent-hover transition-all flex items-center gap-2 shadow-md cursor-pointer"
            >
              <span aria-hidden className="material-symbols-outlined text-[16px]">refresh</span>
              Scan again
            </button>
          )}
        </div>
      </div>
    );
  }

  return null;
}
