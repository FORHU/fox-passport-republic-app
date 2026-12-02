"use client";

import React, { useState, useMemo } from "react";

const WEEKDAYS = ["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"];
const MONTHS = [
  "January",
  "February",
  "March",
  "April",
  "May",
  "June",
  "July",
  "August",
  "September",
  "October",
  "November",
  "December",
];

function toDateStr(year: number, month: number, day: number) {
  return `${year}-${String(month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate();
}

function firstDayOfMonth(year: number, month: number) {
  return new Date(year, month, 1).getDay();
}

// ── Single-date mode ─────────────────────────────────────────────────────────
export interface AvailabilityCalendarSingleProps {
  mode: "single";
  value: string;
  onChange: (date: string) => void;
  bookedDates: string[];
  /**
   * Days the provider marked themselves off — gray instead of red, so their
   * own calendar tells "I'm off" apart from "I'm booked". Not pickable either.
   * Clients don't need the difference: their calendars pass these as booked.
   */
  offDates?: string[];
  accent?: "orange" | "purple" | "lime";
  /**
   * Booked dates are still loading. Days can't be picked until they arrive,
   * so a booked day never shows (or gets chosen) as free.
   */
  loading?: boolean;
}

// ── Multi-date mode (services — pick any number of individual dates) ──────────
export interface AvailabilityCalendarMultiProps {
  mode: "multi";
  values: string[];
  onChange: (dates: string[]) => void;
  bookedDates: string[];
  /**
   * Days the provider marked themselves off — gray instead of red, so their
   * own calendar tells "I'm off" apart from "I'm booked". Not pickable either.
   * Clients don't need the difference: their calendars pass these as booked.
   */
  offDates?: string[];
  accent?: "orange" | "purple" | "lime";
  /**
   * Booked dates are still loading. Days can't be picked until they arrive,
   * so a booked day never shows (or gets chosen) as free.
   */
  loading?: boolean;
}

// ── Date-range mode (assets) ─────────────────────────────────────────────────
export interface AvailabilityCalendarRangeProps {
  mode: "range";
  startValue: string;
  endValue: string;
  onStartChange: (date: string) => void;
  onEndChange: (date: string) => void;
  bookedRanges: { startDate: string; endDate: string; bookedQty: number }[];
  totalQty: number;
  requestedQty: number;
  accent?: "orange" | "purple" | "lime";
  /**
   * Booked dates are still loading. Days can't be picked until they arrive,
   * so a booked day never shows (or gets chosen) as free.
   */
  loading?: boolean;
}

export type AvailabilityCalendarProps =
  | AvailabilityCalendarSingleProps
  | AvailabilityCalendarMultiProps
  | AvailabilityCalendarRangeProps;

const ACCENT_CLASSES = {
  orange: {
    sel: "bg-orange-400 text-black",
    ring: "ring-orange-400/40",
    dot: "bg-orange-400",
  },
  purple: {
    sel: "bg-purple-400 text-black",
    ring: "ring-purple-400/40",
    dot: "bg-purple-400",
  },
  lime: {
    sel: "bg-accent text-black",
    ring: "ring-accent/40",
    dot: "bg-accent",
  },
};

export default function AvailabilityCalendar(props: AvailabilityCalendarProps) {
  const today = new Date();
  // The local calendar date, as DateRangePicker does: `toISOString()` is UTC,
  // so east of Greenwich (Manila, UTC+8) it named yesterday until 08:00 and
  // greyed today out as past.
  const todayStr = toDateStr(
    today.getFullYear(),
    today.getMonth(),
    today.getDate(),
  );

  const [viewYear, setViewYear] = useState(today.getFullYear());
  const [viewMonth, setViewMonth] = useState(today.getMonth());

  const accent = ACCENT_CLASSES[props.accent ?? "lime"];
  const dim = daysInMonth(viewYear, viewMonth);
  const offset = firstDayOfMonth(viewYear, viewMonth);

  const unavailableSet = useMemo(() => {
    if (props.mode === "single" || props.mode === "multi") {
      return new Set(props.bookedDates);
    }
    const { bookedRanges, totalQty, requestedQty } = props;
    const set = new Set<string>();
    for (let d = 1; d <= dim; d++) {
      const ds = toDateStr(viewYear, viewMonth, d);
      let booked = 0;
      for (const r of bookedRanges) {
        if (ds >= r.startDate && ds <= r.endDate) booked += r.bookedQty;
      }
      if (totalQty - booked < requestedQty) set.add(ds);
    }
    return set;
  }, [props, viewYear, viewMonth, dim]);

  const offSet = useMemo(
    () =>
      new Set(
        props.mode === "single" || props.mode === "multi"
          ? (props.offDates ?? [])
          : [],
      ),
    [props],
  );

  const prevMonth = () => {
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

  const loading = props.loading ?? false;

  const handleClick = (ds: string) => {
    if (loading || ds < todayStr || unavailableSet.has(ds) || offSet.has(ds))
      return;

    if (props.mode === "single") {
      props.onChange(ds);
      return;
    }

    if (props.mode === "multi") {
      const next = props.values.includes(ds)
        ? props.values.filter((d) => d !== ds)
        : [...props.values, ds].sort();
      props.onChange(next);
      return;
    }

    // Range mode
    const { startValue, endValue } = props;
    if (!startValue || (startValue && endValue)) {
      props.onStartChange(ds);
      props.onEndChange("");
    } else {
      if (ds < startValue) {
        props.onStartChange(ds);
      } else {
        props.onEndChange(ds);
      }
    }
  };

  const isSelected = (ds: string) => {
    if (props.mode === "single") return ds === props.value;
    if (props.mode === "multi") return props.values.includes(ds);
    return ds === props.startValue || ds === props.endValue;
  };

  const isInRange = (ds: string) => {
    if (props.mode !== "range") return false;
    const { startValue, endValue } = props;
    if (!startValue || !endValue) return false;
    return ds > startValue && ds < endValue;
  };

  const isRangeEdge = (ds: string, edge: "start" | "end") => {
    if (props.mode !== "range") return false;
    return edge === "start" ? ds === props.startValue : ds === props.endValue;
  };

  const cells: (number | null)[] = [];
  for (let i = 0; i < offset; i++) cells.push(null);
  for (let d = 1; d <= dim; d++) cells.push(d);
  while (cells.length % 7 !== 0) cells.push(null);

  return (
    <div className="bg-black/40 border border-white/10 rounded-2xl p-5 select-none">
      {/* Month nav */}
      <div className="flex items-center justify-between mb-4">
        <button
          onClick={prevMonth}
          className="h-8 w-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-white/50 hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]">
            chevron_left
          </span>
        </button>
        <p className="text-sm font-bold text-white tracking-wide">
          {MONTHS[viewMonth]} {viewYear}
        </p>
        <button
          onClick={nextMonth}
          className="h-8 w-8 rounded-lg hover:bg-white/10 flex items-center justify-center text-white/50 hover:text-white transition-colors"
        >
          <span className="material-symbols-outlined text-[20px]">
            chevron_right
          </span>
        </button>
      </div>

      {/* Weekday headers */}
      <div className="grid grid-cols-7 mb-1">
        {WEEKDAYS.map((d) => (
          <div
            key={d}
            className="text-center text-[10px] text-white/25 font-bold uppercase py-1.5"
          >
            {d}
          </div>
        ))}
      </div>

      {/* Day grid */}
      <div
        aria-busy={loading || undefined}
        className={`grid grid-cols-7 gap-y-2 ${loading ? "animate-pulse opacity-40 motion-reduce:animate-none" : ""}`}
      >
        {cells.map((day, i) => {
          if (day === null) return <div key={`e-${i}`} className="h-14" />;
          const ds = toDateStr(viewYear, viewMonth, day);
          const past = ds < todayStr;
          // A day off is shown gray, not red, unless it's also booked.
          const off = offSet.has(ds) && !unavailableSet.has(ds);
          const unavail = unavailableSet.has(ds);
          const sel = isSelected(ds);
          const inRange = isInRange(ds);
          const isToday = ds === todayStr;
          const startEdge = isRangeEdge(ds, "start");
          const endEdge = isRangeEdge(ds, "end");

          return (
            <button
              key={ds}
              onClick={() => handleClick(ds)}
              disabled={loading || past || unavail || off}
              className={[
                "relative h-14 w-full text-sm font-bold transition-all flex items-center justify-center",
                inRange ? "bg-white/5" : "",
                startEdge ? "rounded-l-xl" : "",
                endEdge ? "rounded-r-xl" : "",
                !startEdge && !endEdge && !inRange ? "rounded-xl" : "",
                sel ? `${accent.sel} rounded-xl z-10` : "",
                isToday && !sel ? "ring-1 ring-white/40 rounded-xl" : "",
                !sel && !past && !unavail && !off
                  ? "hover:bg-white/10 hover:rounded-xl cursor-pointer"
                  : "",
                past ? "text-white/15 cursor-not-allowed" : "",
                unavail && !past ? "text-red-400/50 cursor-not-allowed" : "",
                off && !past
                  ? "text-white/35 line-through decoration-white/30 cursor-not-allowed"
                  : "",
                !sel && !past && !unavail && !off ? "text-white/80" : "",
              ]
                .filter(Boolean)
                .join(" ")}
            >
              {day}
              {unavail && !past && (
                <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-red-400/70" />
              )}
              {off && !past && (
                <span className="absolute bottom-1.5 left-1/2 -translate-x-1/2 h-1 w-1 rounded-full bg-white/40" />
              )}
            </button>
          );
        })}
      </div>

      {/* Legend */}
      <div className="flex items-center gap-5 mt-4 pt-3 border-t border-white/8">
        <div className="flex items-center gap-1.5">
          <span className={`h-2.5 w-2.5 rounded-sm ${accent.dot}`} />
          <span className="text-[10px] text-white/35 font-medium">
            Selected
          </span>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-red-500/30 ring-1 ring-red-400/30" />
          <span className="text-[10px] text-white/35 font-medium">
            {props.mode === "range" ? "Fully Booked" : "Unavailable"}
          </span>
        </div>
        {offSet.size > 0 && (
          <div className="flex items-center gap-1.5">
            <span className="h-2.5 w-2.5 rounded-sm bg-white/15 ring-1 ring-white/30" />
            <span className="text-[10px] text-white/35 font-medium">
              Day off
            </span>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-sm bg-white/5 ring-1 ring-white/30" />
          <span className="text-[10px] text-white/35 font-medium">Today</span>
        </div>
        {loading && (
          <span
            role="status"
            className="ml-auto text-[10px] text-white/50 font-medium"
          >
            Checking availability…
          </span>
        )}
      </div>

      {/* Mode hints */}
      {props.mode === "multi" && (
        <p className="text-[10px] text-white/25 text-center mt-2">
          {props.values.length === 0
            ? "Tap dates to select — tap again to deselect"
            : `${props.values.length} date${props.values.length !== 1 ? "s" : ""} selected — tap to add or remove`}
        </p>
      )}
      {props.mode === "range" && (
        <p className="text-[10px] text-white/25 text-center mt-2">
          {!props.startValue
            ? "Click a date to set pickup"
            : !props.endValue
              ? "Now click return date"
              : `${props.startValue} → ${props.endValue}`}
        </p>
      )}
    </div>
  );
}
