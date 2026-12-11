"use client";

import React from "react";
import { ResourceItem } from "@/features/event/data/eventBuilderData";
import { Money } from "@/shared/components/ui/Money";

interface ResourceCardProps {
  item: ResourceItem;
  onDragStart: (e: React.DragEvent, item: ResourceItem) => void;
  onSelect?: (item: ResourceItem) => void;
}

export function ResourceCard({
  item,
  onDragStart,
  onSelect,
}: ResourceCardProps) {
  // Any live venue can be added (api#459). A partner's (or the host's
  // own) joins at once; any other sends its Mayor a request on save.
  const venueTag =
    item.resourceType === "venue" && item.affiliationStatus
      ? item.affiliationStatus === "approved"
        ? { label: "Joins at once", className: "bg-accent/10 text-accent" }
        : { label: "Sends a request", className: "bg-white/5 text-white/50" }
      : null;

  return (
    <div
      draggable
      onDragStart={(e) => onDragStart(e, item)}
      className="group bg-surface-raised border border-white/5 rounded-2xl p-4 transition-colors relative hover:bg-surface-raised hover:border-white/10 cursor-grab"
    >
      <div className="flex gap-4">
        {item.imageUrl ? (
          <img
            src={item.imageUrl}
            alt={item.name}
            className="h-12 w-12 rounded-xl object-cover shrink-0"
          />
        ) : (
          <div className="h-12 w-12 rounded-xl bg-black/40 flex items-center justify-center text-white/50 shrink-0">
            <span className="material-symbols-outlined text-[24px]">
              {item.icon}
            </span>
          </div>
        )}
        <div className="min-w-0 flex-1">
          <div className="flex justify-between items-start gap-2">
            <h4 className="font-bold text-white text-sm truncate pr-1">
              {item.name}
            </h4>
            <span className="text-xs text-accent font-bold font-mono shrink-0">
              <Money amount={item.cost} />
            </span>
          </div>
          {item.providerName && (
            <p className="text-[11px] text-white/60 mt-0.5 truncate">
              by {item.providerName}
            </p>
          )}
          <p className="text-[11px] text-gray-500 mt-1 line-clamp-2">
            {item.desc}
          </p>
          {(venueTag || onSelect) && (
            <div className="mt-3 flex items-center justify-end gap-2">
              {venueTag && (
                <span
                  className={`mr-auto px-2 py-0.5 rounded-full text-[10px] font-bold ${venueTag.className}`}
                >
                  {venueTag.label}
                </span>
              )}
              {onSelect && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(item);
                  }}
                  className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-accent hover:text-black text-[11px] font-bold text-white/80 transition-all flex items-center gap-1 cursor-pointer"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    add
                  </span>
                  Add
                </button>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
