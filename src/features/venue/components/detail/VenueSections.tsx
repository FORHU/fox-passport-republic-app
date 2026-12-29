"use client";

import React from "react";

interface DescriptionSectionProps {
  description: string;
}

export function DescriptionSection({ description }: DescriptionSectionProps) {
  return (
    <div>
      <h3 className="text-2xl font-display font-bold text-white mb-4">
        About this experience
      </h3>
      <p className="text-gray-300 text-base leading-relaxed whitespace-pre-line mb-4">
        {description}
      </p>
      <button className="text-white font-bold underline decoration-accent underline-offset-4 flex items-center gap-1 hover:text-accent transition-colors">
        Show more{" "}
        <span className="material-symbols-outlined text-[18px]">
          chevron_right
        </span>
      </button>
    </div>
  );
}

interface InclusionsSectionProps {
  inclusions: { name: string; icon: string; desc: string }[];
  onOpenCustomBuilder: () => void;
}

export function InclusionsSection({
  inclusions,
  onOpenCustomBuilder,
}: InclusionsSectionProps) {
  return (
    <div>
      <div className="flex items-center justify-between mb-6">
        <h3 className="text-2xl font-display font-bold text-white">
          Included in this Build
        </h3>
        <button
          onClick={onOpenCustomBuilder}
          className="text-xs font-bold text-accent hover:text-white transition-colors flex items-center gap-1"
        >
          <span className="material-symbols-outlined text-[16px]">edit</span>{" "}
          Customize
        </button>
      </div>
      {inclusions.length === 0 ? (
        <p className="text-sm text-text-muted py-4">
          No specific inclusions listed for this venue.
        </p>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          {inclusions.map((svc, i) => (
            <div
              key={i}
              className="flex items-start gap-4 p-4 rounded-2xl bg-white/5 border border-white/5"
            >
              <div className="h-10 w-10 rounded-xl bg-surface-highlight flex items-center justify-center text-white/80 shrink-0">
                <span className="material-symbols-outlined">{svc.icon}</span>
              </div>
              <div>
                <h4 className="font-bold text-white text-sm">{svc.name}</h4>
                <p className="text-xs text-text-muted mt-1 leading-relaxed">
                  {svc.desc}
                </p>
              </div>
            </div>
          ))}
        </div>
      )}
      <div className="mt-4 bg-accent/5 border border-accent/20 rounded-xl p-4 flex gap-3 items-start">
        <span className="material-symbols-outlined text-accent shrink-0">
          info
        </span>
        <div>
          <p className="text-sm text-white font-bold mb-1">Not your vibe?</p>
          <p className="text-xs text-text-muted">
            You can swap the curator, upgrade the sound, or add crazy extras
            like a ramen bar in the
            <button
              onClick={onOpenCustomBuilder}
              className="text-white font-bold underline decoration-accent decoration-2 underline-offset-2 ml-1 hover:text-accent transition-colors"
            >
              Experience Builder
            </button>
            .
          </p>
        </div>
      </div>
    </div>
  );
}

interface AmenitiesSectionProps {
  offers: string[];
}

export function AmenitiesSection({ offers }: AmenitiesSectionProps) {
  const getIcon = (offer: string) => {
    if (offer.includes("Wifi")) return "wifi";
    if (offer.includes("Parking")) return "local_parking";
    if (offer.includes("Kitchen")) return "kitchen";
    if (offer.includes("Air")) return "ac_unit";
    if (offer.includes("Pool")) return "pool";
    return "check_circle";
  };

  return (
    <div>
      <h3 className="text-2xl font-display font-bold text-white mb-6">
        What this place offers
      </h3>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
        {offers.map((offer, i) => (
          <div key={i} className="flex items-center gap-3 text-gray-300">
            <span className="material-symbols-outlined text-[24px] text-white/70">
              {getIcon(offer)}
            </span>
            {offer}
          </div>
        ))}
      </div>
      <button className="mt-8 px-6 py-3 rounded-xl border border-white/10 text-sm font-bold text-white hover:bg-white hover:text-black transition-colors">
        Show all 15 amenities
      </button>
    </div>
  );
}
