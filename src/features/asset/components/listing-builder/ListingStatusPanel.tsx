"use client";

import React from "react";
import {
  CategoryItem,
  ListingType,
} from "@/features/asset/data/listingBuilderData";
import { LISTING_LABELS, type ListingLabels } from "./listingLabels";

import { Money } from "@/shared/components/ui/Money";

interface ListingStatusPanelProps {
  activeType: ListingType;
  /** Overrides the Studio wording, e.g. the Gig Studio. */
  labels?: ListingLabels;
  categories: CategoryItem[];
  category: string;
  customCategory: string;
  condition: string;
  price: number;
  unit: string;
  completionPercentage: number;
  isReadyToPublish: boolean;
  previewHref?: string;
  /** Opens an in-page preview of the unsaved form; wins over `previewHref`. */
  onPreview?: () => void;
}

export function ListingStatusPanel({
  activeType,
  labels: labelsProp,
  categories,
  category,
  customCategory,
  condition,
  price,
  unit,
  completionPercentage,
  isReadyToPublish,
  previewHref,
  onPreview,
}: ListingStatusPanelProps) {
  const labels = labelsProp ?? LISTING_LABELS[activeType];
  const handlePreview =
    onPreview ??
    (previewHref ? () => window.open(previewHref, "_blank") : undefined);
  const displayCategory =
    category === "other" && customCategory
      ? customCategory
      : categories.find((c) => c.id === category)?.label || "-";

  return (
    <aside className="w-full lg:w-80 shrink-0 border-t lg:border-t-0 lg:border-l border-white/5 bg-surface flex flex-col shadow-2xl z-10">
      <div className="p-4 sm:p-6 border-b border-white/5">
        <h3 className="font-display font-bold text-white text-lg">
          Listing Status
        </h3>
        <p className="text-xs text-text-muted">Review & Publish</p>
      </div>

      <div className="lg:flex-1 lg:overflow-y-auto p-4 sm:p-6 space-y-6">
        {/* Completion */}
        <div className="bg-surface-highlight/30 rounded-xl p-4 border border-white/5">
          <h4 className="text-xs font-bold text-white mb-2">Completion</h4>
          <div className="h-2 w-full bg-black/40 rounded-full overflow-hidden mb-2">
            <div
              className="h-full bg-accent transition-all duration-500"
              style={{ width: `${completionPercentage}%` }}
            />
          </div>
          <p className="text-[10px] text-text-muted">
            {isReadyToPublish ? "Ready to publish" : "Missing photo & fields"}
          </p>
        </div>

        {/* Details */}
        <div className="space-y-4">
          <div className="flex justify-between text-sm">
            <span className="text-text-muted">Type</span>
            <span className="text-white">{labels.noun}</span>
          </div>
          <div className="flex justify-between text-sm">
            <span className="text-text-muted">Category</span>
            <span className="text-white capitalize">{displayCategory}</span>
          </div>
          {activeType === "inventory" && (
            <div className="flex justify-between text-sm">
              <span className="text-text-muted">Condition</span>
              <span className="text-white capitalize">{condition}</span>
            </div>
          )}
          <div className="h-px bg-white/10 w-full my-2" />
          <div className="flex justify-between items-end">
            <span className="text-sm font-bold text-white">Listing Price</span>
            <div className="text-right">
              {price > 0 ? (
                <>
                  <span className="block text-lg font-bold text-accent font-mono">
                    <Money amount={price} />
                  </span>
                  <span className="text-[10px] text-text-muted uppercase">
                    {unit}
                  </span>
                </>
              ) : (
                <span className="block text-sm font-medium text-text-muted">
                  No price yet
                </span>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="p-4 sm:p-6 border-t border-white/5 bg-surface">
        <button
          type="button"
          onClick={handlePreview}
          disabled={!handlePreview}
          title={
            onPreview
              ? `Preview your ${labels.lowerNoun} as customers will see it`
              : previewHref
                ? "Open public listing page"
                : "Publish or save a draft first"
          }
          className={`w-full py-3 rounded-xl border text-sm font-bold transition-all ${
            handlePreview
              ? "border-white/10 hover:bg-white hover:text-black text-white cursor-pointer"
              : "border-white/5 text-white/20 cursor-not-allowed"
          }`}
        >
          Preview Page
        </button>
      </div>
    </aside>
  );
}
