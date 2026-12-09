"use client";

import * as React from "react";
import { cn } from "@/shared/lib/utils";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import {
  MAX_DESCRIPTION,
  MAX_NAME,
  MIN_NAME,
  pick,
  step,
  type EventVisibility,
} from "@/features/booking/lib/visibility";

const OPTIONS = [
  {
    isPublic: false,
    icon: "lock",
    title: "Private",
    body: "Only the people you add can see it.",
  },
  {
    isPublic: true,
    icon: "public",
    title: "Public",
    body: "Anyone on FoxPassport will be able to find it and join for free.",
  },
] as const;

/**
 * "Who can come?" while booking (web parity with mobile#561): private, the
 * default, or public with a name, a description and open spots. `room` is the
 * booked guests not on the guest list, the most spots that can be opened.
 */
export function WhoCanCome({
  value,
  onChange,
  room,
  listed,
  className,
  ref,
}: {
  value: EventVisibility;
  onChange: (v: EventVisibility) => void;
  room: number;
  /** How many are on the guest list. */
  listed: number;
  className?: string;
  /** The section, for Edit in the summary to scroll to and focus. */
  ref?: React.Ref<HTMLDivElement>;
}) {
  const id = React.useId();
  const nameTrimmed = value.name.trim().length;

  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={cn(
        "glass-card rounded-2xl sm:rounded-[2rem] p-3 sm:p-8 border border-white/10 focus:outline-none",
        className,
      )}
    >
      <div className="flex items-center gap-2 sm:gap-3 mb-3 sm:mb-6">
        <span
          aria-hidden
          className="material-symbols-outlined text-accent text-lg sm:text-2xl"
        >
          diversity_3
        </span>
        <h3
          id={`${id}-title`}
          className="text-base sm:text-xl font-display font-bold text-white"
        >
          Who can come?
        </h3>
      </div>

      <div
        role="radiogroup"
        aria-labelledby={`${id}-title`}
        className="grid gap-3 sm:grid-cols-2"
      >
        {OPTIONS.map((o) => {
          const selected = value.isPublic === o.isPublic;
          return (
            <button
              key={o.title}
              type="button"
              role="radio"
              aria-checked={selected}
              onClick={() => onChange(pick(value, o.isPublic, room))}
              className={cn(
                "flex items-start gap-3 text-left rounded-2xl p-3 sm:p-4 border transition-colors",
                selected
                  ? "border-accent bg-accent/10"
                  : "border-white/10 bg-black/20 hover:border-white/30",
              )}
            >
              <span
                aria-hidden
                className="material-symbols-outlined text-white text-[22px]"
              >
                {o.icon}
              </span>
              <span className="flex-1 min-w-0">
                <span className="block text-sm sm:text-base font-bold text-white">
                  {o.title}
                </span>
                <span className="block text-xs sm:text-sm text-text-muted">
                  {o.body}
                </span>
              </span>
              <span
                aria-hidden
                className={cn(
                  "material-symbols-outlined text-[20px]",
                  selected ? "text-accent" : "text-white/40",
                )}
              >
                {selected ? "radio_button_checked" : "radio_button_unchecked"}
              </span>
            </button>
          );
        })}
      </div>

      {value.isPublic && (
        <div className="mt-4 sm:mt-6 space-y-4">
          <div>
            <label
              htmlFor={`${id}-name`}
              className="block text-sm font-bold text-white mb-1.5"
            >
              Event name
            </label>
            <input
              id={`${id}-name`}
              type="text"
              value={value.name}
              maxLength={MAX_NAME}
              onChange={(e) => onChange({ ...value, name: e.target.value })}
              aria-describedby={`${id}-name-hint`}
              className="w-full rounded-xl bg-black/20 border border-white/10 px-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:border-accent"
            />
            <p id={`${id}-name-hint`} className="mt-1 text-xs text-text-muted">
              {nameTrimmed > 0 && nameTrimmed < MIN_NAME
                ? `At least ${MIN_NAME} characters.`
                : "What people will see when they find it."}
            </p>
          </div>

          <div>
            <label
              htmlFor={`${id}-about`}
              className="block text-sm font-bold text-white mb-1.5"
            >
              What is it about?
            </label>
            <textarea
              id={`${id}-about`}
              value={value.description}
              maxLength={MAX_DESCRIPTION}
              rows={4}
              onChange={(e) =>
                onChange({ ...value, description: e.target.value })
              }
              aria-describedby={`${id}-about-count`}
              className="w-full rounded-xl bg-black/20 border border-white/10 px-4 py-3 text-white placeholder:text-white/30 focus:outline-none focus:border-accent resize-y"
            />
            <p
              id={`${id}-about-count`}
              className="mt-1 text-right text-xs text-text-muted"
            >
              {value.description.length} / {MAX_DESCRIPTION}
            </p>
          </div>

          <div className="flex items-center justify-between gap-3 bg-black/20 p-3 sm:p-4 rounded-2xl border border-white/5">
            <div>
              <p className="text-sm sm:text-base font-bold text-white">
                Open spots
              </p>
              <p className="text-xs sm:text-sm text-text-muted">
                {listed === 0
                  ? `Up to ${room}`
                  : `Up to ${room}. ${
                      listed === 1
                        ? "Your listed guest keeps a place."
                        : `Your ${listed} listed guests keep theirs.`
                    }`}
              </p>
            </div>
            <div className="flex items-center gap-3 bg-surface rounded-full p-1 border border-white/10">
              <button
                type="button"
                aria-label="Fewer open spots"
                disabled={value.openSpots <= 1}
                onClick={() => onChange(step(value, -1, room))}
                className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-surface-highlight text-white hover:bg-white/10 flex items-center justify-center transition-colors disabled:opacity-40"
              >
                <span
                  aria-hidden
                  className="material-symbols-outlined text-[18px]"
                >
                  remove
                </span>
              </button>
              <span
                aria-live="polite"
                aria-label={`${value.openSpots} open spots`}
                className="text-lg sm:text-xl font-bold font-display w-8 text-center text-white"
              >
                {value.openSpots}
              </span>
              <button
                type="button"
                aria-label="More open spots"
                disabled={value.openSpots >= room}
                onClick={() => onChange(step(value, 1, room))}
                className="h-8 w-8 sm:h-10 sm:w-10 rounded-full bg-white text-black hover:bg-accent flex items-center justify-center transition-colors disabled:opacity-40"
              >
                <span
                  aria-hidden
                  className="material-symbols-outlined text-[18px]"
                >
                  add
                </span>
              </button>
            </div>
          </div>

          {room < 1 ? (
            <InlineAlert tone="warning">
              Your guest list takes every place. Remove someone, or book for
              more guests.
            </InlineAlert>
          ) : value.openSpots > room ? (
            <InlineAlert tone="warning">
              Only {room} {room === 1 ? "place is" : "places are"} free. Lower
              the open spots, or book for more guests.
            </InlineAlert>
          ) : null}
        </div>
      )}
    </div>
  );
}

export default WhoCanCome;
