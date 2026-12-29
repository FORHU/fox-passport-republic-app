"use client";

import React, { useId } from "react";
import { Sparkles } from "lucide-react";
import { roleTextColor } from "@/shared/constants/roles";

interface Option {
  value: string;
  label: string;
}

interface SpecializationPickerProps {
  options: Option[];
  value: string[];
  onChange: (v: string[]) => void;
  accentColor: string;
  /** Most choices allowed; `Infinity` for no cap. */
  max?: number;
  /** At least one choice is needed (Providers, RR-3). */
  required?: boolean;
}

export default function SpecializationPicker({
  options,
  value,
  onChange,
  accentColor,
  max = 3,
  required = false,
}: SpecializationPickerProps) {
  const labelId = useId();
  const capped = Number.isFinite(max);
  const toggle = (opt: string) => {
    if (value.includes(opt)) {
      onChange(value.filter((v) => v !== opt));
    } else if (value.length < max) {
      onChange([...value, opt]);
    }
  };

  return (
    <div className="space-y-3">
      <div>
        <p
          id={labelId}
          className="text-sm font-bold text-white/80 uppercase tracking-wider flex items-center gap-2"
        >
          <Sparkles size={14} style={{ color: accentColor }} />
          Specializations
          <span className="text-white/30 normal-case font-normal tracking-normal text-xs">
            {required
              ? capped
                ? `(pick 1 to ${max})`
                : "(pick at least one)"
              : `(optional${capped ? `, pick up to ${max}` : ""})`}
          </span>
        </p>
        <p className="text-xs text-white/40 mt-1">
          These declared specializations help clients find you. You can earn
          more through your track record.
        </p>
      </div>
      <div
        role="group"
        aria-labelledby={labelId}
        className="flex flex-wrap gap-2"
      >
        {options.map((opt) => {
          const selected = value.includes(opt.value);
          const disabled = !selected && value.length >= max;
          return (
            <button
              key={opt.value}
              type="button"
              aria-pressed={selected}
              onClick={() => toggle(opt.value)}
              disabled={disabled}
              className="px-3 py-1.5 rounded-full text-sm font-medium border transition-all"
              style={
                selected
                  ? {
                      backgroundColor: `color-mix(in srgb, ${accentColor} 13%, transparent)`,
                      borderColor: accentColor,
                      color: roleTextColor(accentColor),
                    }
                  : {
                      backgroundColor: "transparent",
                      borderColor:
                        "color-mix(in srgb, var(--color-white) 12%, transparent)",
                      color: disabled
                        ? "color-mix(in srgb, var(--color-white) 40%, transparent)"
                        : "color-mix(in srgb, var(--color-white) 70%, transparent)",
                    }
              }
            >
              {opt.label}
            </button>
          );
        })}
      </div>
    </div>
  );
}
