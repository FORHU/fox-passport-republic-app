"use client";

import React, { useMemo, useState } from "react";
import {
  MONTHS,
  WEEKDAYS,
  monthCells,
  toDateStr,
  todayStr,
} from "@/features/venue/helpers/calendar";

interface VenueClosedDaysPickerProps {
  /** Closed days, `YYYY-MM-DD`. */
  closedDays: string[];
  onToggle: (day: string) => void;
}

function closedCountLabel(n: number) {
  if (n === 0) return "No days closed";
  return n === 1 ? "1 day closed" : `${n} days closed`;
}

/**
 * The days a new venue is closed, picked while creating it, as in mobile's
 * Venue Studio Availability step (mobile#506): a click closes an open day and
 * opens a closed one. Nothing is saved here; the builder sends the days once
 * as `blockedDates`. A saved venue's days are changed on its edit page
 * (`VenueAvailabilitySection`), which also shows the days citizens booked.
 */
export function VenueClosedDaysPicker({
  closedDays,
  onToggle,
}: VenueClosedDaysPickerProps) {
  const now = new Date();
  const today = todayStr(now);
  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());

  const closed = useMemo(() => new Set(closedDays), [closedDays]);
  const cells = useMemo(
    () => monthCells(viewYear, viewMonth),
    [viewYear, viewMonth],
  );
  const upcomingClosed = closedDays.filter((d) => d >= today).length;
  // Like mobile: no going back before the current month.
  const atCurrentMonth =
    viewYear === now.getFullYear() && viewMonth === now.getMonth();

  const prevMonth = () => {
    if (atCurrentMonth) return;
    if (viewMonth === 0) {
      setViewYear((y) => y - 1);
      setViewMonth(11);
    } else setViewMonth((m) => m - 1);
  };
  const nextMonth = () => {
    if (viewMonth === 11) {
      setViewYear((y) => y + 1);
      setViewMonth(0);
    } else setViewMonth((m) => m + 1);
  };

  return (
    <section
      aria-labelledby="venue-closed-days-title"
      className="rounded-[2rem] border border-white/10 bg-surface/30 p-8"
    >
      <div className="flex flex-wrap justify-between items-center gap-4 mb-6">
        <div>
          <h3
            id="venue-closed-days-title"
            className="text-lg font-bold text-white flex items-center gap-2"
          >
            <span
              className="material-symbols-outlined text-accent"
              aria-hidden="true"
            >
              event_available
            </span>
            Availability
          </h3>
          <p className="text-xs text-text-muted">
            Tap a day to close it, and again to open it. Citizens can&apos;t
            book closed days.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={prevMonth}
            disabled={atCurrentMonth}
            aria-label="Previous month"
            className="h-8 w-8 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent"
          >
            <span
              className="material-symbols-outlined text-[16px]"
              aria-hidden="true"
            >
              chevron_left
            </span>
          </button>
          <span
            className="text-sm font-bold text-white w-32 text-center"
            aria-live="polite"
          >
            {MONTHS[viewMonth]} {viewYear}
          </span>
          <button
            type="button"
            onClick={nextMonth}
            aria-label="Next month"
            className="h-8 w-8 rounded-full border border-white/10 flex items-center justify-center hover:bg-white/10 transition-colors"
          >
            <span
              className="material-symbols-outlined text-[16px]"
              aria-hidden="true"
            >
              chevron_right
            </span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 mb-1" aria-hidden="true">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="text-center text-[10px] text-white/40 font-bold py-1 tracking-wider"
          >
            {d}
          </div>
        ))}
      </div>

      <div className="grid grid-cols-7 gap-1.5">
        {cells.map((day, i) => {
          if (day === null) return <div key={`e-${i}`} className="h-11" />;
          const ds = toDateStr(viewYear, viewMonth, day);
          const past = ds < today;
          const isClosed = closed.has(ds) && !past;
          const fullDate = new Date(viewYear, viewMonth, day).toLocaleDateString(
            undefined,
            { weekday: "long", month: "long", day: "numeric", year: "numeric" },
          );

          return (
            <button
              key={ds}
              type="button"
              disabled={past}
              aria-pressed={past ? undefined : isClosed}
              aria-label={`${fullDate}, ${isClosed ? "Closed by you" : "Open"}`}
              onClick={() => onToggle(ds)}
              className={[
                "h-11 rounded-xl text-[13px] font-semibold transition-all duration-150 flex items-center justify-center border",
                isClosed
                  ? "bg-white/10 border-white/20 text-white/70 hover:bg-white/15 cursor-pointer"
                  : past
                    ? "border-transparent text-white/15 cursor-not-allowed"
                    : "border-white/5 text-white/80 hover:border-accent/40 hover:bg-accent/5 cursor-pointer",
                ds === today ? "ring-1 ring-white/50" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {day}
            </button>
          );
        })}
      </div>

      <div className="flex items-center gap-4 mt-5 text-[11px] text-white/40">
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-white/20 border border-white/30" />
          Closed by you
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full border border-white/10" />
          Open
        </div>
      </div>

      <p className="mt-3 text-sm text-white/80" aria-live="polite">
        {closedCountLabel(upcomingClosed)}
      </p>
    </section>
  );
}

export default VenueClosedDaysPicker;
