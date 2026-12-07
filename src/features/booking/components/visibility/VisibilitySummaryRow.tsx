"use client";

import * as React from "react";
import {
  visibilityLabel,
  type EventVisibility,
} from "@/features/booking/lib/visibility";

/**
 * The booking summary's "Who can come" row, with Edit back to the section
 * (mobile's Review row, mobile#561).
 */
export function VisibilitySummaryRow({
  value,
  section,
}: {
  value: EventVisibility;
  /** The "Who can come?" section Edit scrolls to and focuses. */
  section: React.RefObject<HTMLDivElement | null>;
}) {
  return (
    <div className="flex items-start gap-3">
      <div className="h-8 w-8 rounded-full bg-white/5 flex items-center justify-center text-text-muted shrink-0">
        <span aria-hidden className="material-symbols-outlined text-[16px]">
          {value.isPublic ? "public" : "lock"}
        </span>
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-bold text-white">{visibilityLabel(value)}</p>
        <p className="text-xs text-text-muted">Who can come</p>
      </div>
      <button
        type="button"
        aria-label="Edit who can come"
        onClick={() => {
          const el = section.current;
          if (!el) return;
          el.scrollIntoView({ behavior: "smooth", block: "center" });
          el.focus({ preventScroll: true });
        }}
        className="text-xs font-bold text-accent hover:underline"
      >
        Edit
      </button>
    </div>
  );
}

export default VisibilitySummaryRow;
