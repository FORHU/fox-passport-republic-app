"use client";

import React from "react";

export interface InclusionItem {
  name: string;
  icon: string;
  desc: string;
  imageUrl?: string;
  /** What it is: "Event Foxer", "Venue · Makati", "Service · Photography". */
  kind?: string;
  /** Who supplies it, when that's someone other than the item itself. */
  provider?: string;
  /** An add-on the Citizen can leave out. */
  optional?: boolean;
  /**
   * Whether its Supplier agreed (app#527): `awaiting` while they decide,
   * `toConfirm` while no Supplier holds the line. Unset or `confirmed` shows
   * no label.
   */
  status?: "confirmed" | "awaiting" | "toConfirm";
}

const STATUS_LABEL: Record<"awaiting" | "toConfirm", string> = {
  awaiting: "Awaiting confirmation",
  toConfirm: "Provider to be confirmed",
};

export interface EventInclusionsProps {
  inclusions: InclusionItem[];
  isPreview?: boolean;
  onCustomizeClick?: () => void;
}

export function EventInclusions({
  inclusions,
  isPreview = false,
  onCustomizeClick,
}: EventInclusionsProps) {
  if (inclusions.length === 0 && !isPreview) return null;

  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <div>
          <h3 className="text-2xl font-display font-bold text-white">
            What&apos;s in this package
          </h3>
          <p className="text-xs text-text-muted mt-1">
            Who runs it, where it&apos;s held, and every service and item it
            includes.
          </p>
        </div>
        {onCustomizeClick && (
          <button
            onClick={onCustomizeClick}
            className="text-xs font-bold text-accent flex items-center gap-1 cursor-pointer hover:underline"
          >
            <span className="material-symbols-outlined text-[16px]">edit</span>{" "}
            Customize
          </button>
        )}
      </div>

      {inclusions.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {inclusions.map((svc, i) => (
            <div
              key={i}
              className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/5"
            >
              {svc.imageUrl ? (
                <img
                  src={svc.imageUrl}
                  alt={svc.name}
                  className="h-10 w-10 rounded-xl object-cover shrink-0"
                />
              ) : (
                <div className="h-10 w-10 rounded-xl bg-surface-highlight flex items-center justify-center text-white/80 shrink-0">
                  <span className="material-symbols-outlined">{svc.icon}</span>
                </div>
              )}
              <div className="min-w-0">
                {svc.kind && (
                  <p className="text-[10px] font-bold uppercase tracking-wider text-accent/80">
                    {svc.kind}
                    {svc.optional && (
                      <span className="ml-2 text-white/40">
                        Optional add-on
                      </span>
                    )}
                  </p>
                )}
                <h4 className="font-bold text-white text-sm">{svc.name}</h4>
                {svc.provider && (
                  <p className="text-xs text-white/60 mt-0.5">
                    by {svc.provider}
                  </p>
                )}
                {(svc.status === "awaiting" || svc.status === "toConfirm") && (
                  <p className="text-xs text-amber-400 mt-0.5">
                    {STATUS_LABEL[svc.status]}
                  </p>
                )}
                {svc.desc && (
                  <p className="text-xs text-text-muted mt-1 leading-relaxed">
                    {svc.desc}
                  </p>
                )}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="rounded-2xl border border-dashed border-white/10 p-8 text-center">
          <span className="material-symbols-outlined text-4xl text-white/15 block mb-2">
            inventory_2
          </span>
          <p className="text-sm text-white/25">
            No venues, gear, or services added yet.
          </p>
          <p className="text-xs text-white/15 mt-1">
            Drag items into the builder to include them.
          </p>
        </div>
      )}
    </div>
  );
}
