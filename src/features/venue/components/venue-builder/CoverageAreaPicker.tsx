"use client";

import React, { useId, useRef } from "react";
import { Check } from "lucide-react";
import {
  VENUE_COVERAGE_AREAS,
  type CoverageArea,
} from "@/features/venue/types/venue";
import {
  COVERAGE_AREA_HINTS,
  COVERAGE_AREA_LABELS,
} from "@/features/venue/data/venueBuilderData";

interface CoverageAreaPickerProps {
  value: CoverageArea | null;
  onChange: (value: CoverageArea | null) => void;
}

/**
 * How far a venue serves, one of six areas from the barangay up to across
 * countries (mobile#498). Optional: Clear puts it back to none.
 *
 * A radio group: Tab reaches it once, arrow keys move the choice.
 */
export function CoverageAreaPicker({ value, onChange }: CoverageAreaPickerProps) {
  const headingId = useId();
  const hintId = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  // The one card Tab lands on: the chosen one, or the first.
  const tabStop = value ? VENUE_COVERAGE_AREAS.indexOf(value) : 0;

  const move = (from: number, step: number) => {
    const n = VENUE_COVERAGE_AREAS.length;
    const to = (from + step + n) % n;
    onChange(VENUE_COVERAGE_AREAS[to]);
    refs.current[to]?.focus();
  };

  const onKeyDown = (e: React.KeyboardEvent, index: number) => {
    switch (e.key) {
      case "ArrowRight":
      case "ArrowDown":
        e.preventDefault();
        move(index, 1);
        break;
      case "ArrowLeft":
      case "ArrowUp":
        e.preventDefault();
        move(index, -1);
        break;
      case "Home":
        e.preventDefault();
        move(0, 0);
        break;
      case "End":
        e.preventDefault();
        move(VENUE_COVERAGE_AREAS.length - 1, 0);
        break;
    }
  };

  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 mb-1">
        <span
          id={headingId}
          className="text-[10px] uppercase font-bold text-white/40 tracking-widest"
        >
          Coverage area
        </span>
        {value && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="text-[11px] text-white/50 hover:text-white underline underline-offset-2"
          >
            Clear
          </button>
        )}
      </div>
      <p id={hintId} className="text-xs text-white/40 mb-3">
        How far does your venue serve? Pick the one that fits best.
      </p>
      <div
        role="radiogroup"
        aria-labelledby={headingId}
        aria-describedby={hintId}
        className="grid grid-cols-2 sm:grid-cols-3 gap-2"
      >
        {VENUE_COVERAGE_AREAS.map((area, i) => {
          const selected = value === area;
          return (
            <button
              key={area}
              ref={(el) => {
                refs.current[i] = el;
              }}
              type="button"
              role="radio"
              aria-checked={selected}
              tabIndex={i === tabStop ? 0 : -1}
              onClick={() => onChange(area)}
              onKeyDown={(e) => onKeyDown(e, i)}
              className={`relative text-left rounded-xl border px-3 py-3 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
                selected
                  ? "border-accent bg-accent/10"
                  : "border-white/10 bg-white/5 hover:border-white/25"
              }`}
            >
              <span
                className={`block text-sm font-semibold pr-5 ${selected ? "text-white" : "text-white/80"}`}
              >
                {COVERAGE_AREA_LABELS[area]}
              </span>
              <span className="block mt-0.5 text-[11px] leading-snug text-white/45">
                {COVERAGE_AREA_HINTS[area]}
              </span>
              {selected && (
                <Check
                  size={14}
                  aria-hidden
                  className="absolute top-3 right-3 text-accent"
                />
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
}
