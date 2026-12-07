import React from "react";
import {
  COVERAGE_AREA_HINTS,
  COVERAGE_AREA_LABELS,
} from "@/features/venue/data/venueBuilderData";
import type { CoverageArea } from "@/features/venue/types/venue";

/**
 * "Serves: City-wide" in the venue highlights (mobile#498). Nothing for a
 * venue without a coverage area, or with one this app doesn't know yet.
 */
export function VenueCoverage({ area }: { area?: CoverageArea | null }) {
  const label = area ? COVERAGE_AREA_LABELS[area] : undefined;
  if (!area || !label) return null;
  return (
    <div className="flex gap-4 items-start">
      <span
        aria-hidden
        className="material-symbols-outlined text-white text-2xl mt-1"
      >
        travel_explore
      </span>
      <div>
        <h3 className="font-bold text-white text-base">Serves: {label}</h3>
        <p className="text-sm text-text-muted">{COVERAGE_AREA_HINTS[area]}</p>
      </div>
    </div>
  );
}
