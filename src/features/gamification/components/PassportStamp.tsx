"use client";

import React from "react";
import { PassportStamp } from "@/features/gamification/types/gamification";
import FoxStamp, {
  formatStampDate,
} from "@/shared/components/FoxStamp/FoxStamp";

// Deterministic rotation — varies per stamp so the grid looks natural
const ROTATIONS = [-3, 2, -1.5, 3, -2, 1, -3.5, 2.5, -1];

interface PassportStampCardProps {
  stamp: PassportStamp;
  onClick?: () => void;
  index?: number;
}

/** One passport stamp: the fox stamp with its place and date (app#457). */
export default function PassportStampCard({
  stamp,
  onClick,
  index = 0,
}: PassportStampCardProps) {
  const rotate = ROTATIONS[index % ROTATIONS.length];

  return (
    <div
      onClick={onClick}
      className="cursor-pointer hover:scale-105 transition-transform duration-300 flex flex-col items-center justify-center gap-2 py-4 px-2"
    >
      <FoxStamp
        placeName={stamp.placeName || stamp.location.split(",")[0]}
        detail={formatStampDate(stamp.eventDate)}
        size={176}
        rotate={rotate}
      />
      <p className="text-xs text-white/60 text-center line-clamp-2 max-w-[11rem]">
        {stamp.eventTitle}
      </p>
    </div>
  );
}

interface PassportGridProps {
  stamps: PassportStamp[];
  onStampClick?: (stamp: PassportStamp) => void;
  className?: string;
}

export function PassportGrid({
  stamps,
  onStampClick,
  className = "",
}: PassportGridProps) {
  if (stamps.length === 0) {
    return (
      <div className="flex flex-col items-center py-24 opacity-20 text-center">
        <span className="text-7xl mb-4">📖</span>
        <h3 className="text-xl font-bold text-white mb-2">No stamps yet</h3>
        <p className="text-sm text-white/60 max-w-xs">
          Attend or organize events to start collecting passport stamps.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 ${className}`}
    >
      {stamps.map((stamp, i) => (
        <PassportStampCard
          key={stamp.id}
          stamp={stamp}
          index={i}
          onClick={() => onStampClick?.(stamp)}
        />
      ))}
    </div>
  );
}
