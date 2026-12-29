"use client";

import React, { useRef, useId } from "react";
import { ListingType } from "@/features/asset/data/listingBuilderData";
import { LISTING_LABELS, type ListingLabels } from "./listingLabels";
import { toast } from "sonner";
import { Money } from "@/shared/components/ui/Money";
import { checkUploadFile, UPLOAD_ACCEPT } from "@/shared/lib/uploadRules";
import { descriptionError, nameError } from "@/shared/lib/limits";

interface ListingPreviewCardProps {
  activeType: ListingType;
  /** Overrides the Studio wording, e.g. the Gig Studio. */
  labels?: ListingLabels;
  title: string;
  description: string;
  price: number;
  unit: string;
  status: string;
  image: string;
  displayCategory: string;
  showGuide: boolean;
  onCloseGuide: () => void;
  onTitleChange: (title: string) => void;
  onDescriptionChange: (desc: string) => void;
  onImageUpload: (url: string) => void;
  /** Extra content rendered below the preview card, inside the same
   *  scrollable column — e.g. an availability calendar. */
  children?: React.ReactNode;
}

export function ListingPreviewCard({
  activeType,
  labels: labelsProp,
  title,
  description,
  price,
  unit,
  status,
  image,
  displayCategory,
  showGuide,
  onCloseGuide,
  onTitleChange,
  onDescriptionChange,
  onImageUpload,
  children,
}: ListingPreviewCardProps) {
  const fieldId = useId();
  const labels = labelsProp ?? LISTING_LABELS[activeType];
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // Cleared so picking the same file again after a rejection still fires.
    e.target.value = "";
    if (file) {
      // Caught here, not at Publish: the upload only takes these types, and
      // `image/*` would also let through HEIC/AVIF photos it then refuses.
      const problem = checkUploadFile(file, "image");
      if (problem) {
        toast.error(problem);
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        if (reader.result) onImageUpload(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  return (
    <main className="order-first lg:order-none lg:flex-1 lg:overflow-y-auto p-4 sm:p-6 lg:p-8 bg-canvas flex flex-col items-center">
      <input
        ref={fileInputRef}
        type="file"
        accept={UPLOAD_ACCEPT.image}
        className="hidden"
        onChange={handleFileChange}
      />
      <div className="w-full max-w-2xl space-y-8">
        {/* Guide */}
        {showGuide && (
          <div className="bg-accent/5 border border-accent/20 rounded-2xl p-4 flex items-start gap-4 relative">
            <div className="h-6 w-6 rounded-full bg-accent text-black flex items-center justify-center font-bold shrink-0 text-xs">
              i
            </div>
            <div>
              <h4 className="font-bold text-white text-sm mb-1">
                Listing Details
              </h4>
              <p className="text-xs text-text-muted">
                A clear title and description help find exactly what they need.
              </p>
            </div>
            <button
              onClick={onCloseGuide}
              className="absolute top-2 right-2 text-white/30 hover:text-white"
            >
              <span className="material-symbols-outlined text-[16px]">
                close
              </span>
            </button>
          </div>
        )}

        {/* Title & Description Inputs */}
        <div className="rounded-[2rem] overflow-hidden border border-white/10 bg-surface p-5 sm:p-8 space-y-6 sm:space-y-8 w-full">
          <div>
            <label htmlFor={`${fieldId}-title`} className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block">
              {labels.noun} Title
            </label>
            <input id={`${fieldId}-title`}
              type="text"
              value={title}
              onChange={(e) => onTitleChange(e.target.value)}
              placeholder={
                activeType === "inventory"
                  ? "e.g. Pioneer CDJ-3000"
                  : "e.g. Event Photography"
              }
              aria-invalid={!!nameError(title)}
              className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-sm text-white placeholder-white/30 focus:border-accent/30 outline-none transition-colors"
            />
            {nameError(title) && (
              <p role="alert" className="mt-1.5 text-[10px] text-red-400">
                {nameError(title)}
              </p>
            )}
          </div>
          <div>
            <label
              htmlFor={`${fieldId}-description`}
              className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block"
            >
              Description
            </label>
            <textarea
              id={`${fieldId}-description`}
              value={description}
              onChange={(e) => onDescriptionChange(e.target.value)}
              placeholder={labels.descriptionPlaceholder}
              aria-invalid={!!descriptionError(description)}
              className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-sm text-white placeholder-white/30 resize-none h-40 focus:border-accent/30 outline-none transition-colors"
            />
            {descriptionError(description) && (
              <p role="alert" className="mt-1.5 text-[10px] text-red-400">
                {descriptionError(description)}
              </p>
            )}
          </div>
        </div>

        {/* Preview Card */}
        <div className="relative group w-full max-w-[320px] mx-auto perspective-1000">
          {image && (
            <div className="absolute -inset-1 bg-transparent rounded-[2.2rem] blur opacity-25 group-hover:opacity-50 transition duration-500" />
          )}
          <div className="relative bg-surface-raised rounded-[2rem] overflow-hidden border border-white/10 shadow-2xl">
            {/* Image Area */}
            <div
              className={`relative aspect-square overflow-hidden bg-black/50 group/img ${
                !image
                  ? "flex items-center justify-center border-b border-white/5"
                  : ""
              }`}
            >
              {image ? (
                <>
                  <img
                    src={image}
                    alt="Preview"
                    className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-black/40 opacity-0 group-hover/img:opacity-100 transition-opacity flex items-center justify-center">
                    <button
                      onClick={() => fileInputRef.current?.click()}
                      className="px-4 py-2 rounded-full bg-white/20 backdrop-blur-md border border-white/20 text-white text-xs font-bold hover:bg-white hover:text-black"
                    >
                      Change
                    </button>
                  </div>
                  <div className="absolute top-3 right-3">
                    <span
                      className={`px-2 py-1 rounded-lg text-[10px] font-bold border ${
                        status === "available" || status === "active"
                          ? "bg-green-500/20 text-green-400 border-green-500/30"
                          : "bg-white/10 text-white/60 border-white/20"
                      } uppercase tracking-wider backdrop-blur-md`}
                    >
                      {status}
                    </span>
                  </div>
                </>
              ) : (
                <button
                  onClick={() => fileInputRef.current?.click()}
                  className="flex flex-col items-center justify-center gap-3 text-white/30 hover:text-white transition-all group/upload w-full h-full hover:bg-white/5"
                >
                  <div className="h-16 w-16 rounded-full border-2 border-dashed border-white/20 flex items-center justify-center group-hover/upload:border-accent group-hover/upload:text-accent">
                    <span className="material-symbols-outlined text-3xl">
                      add_a_photo
                    </span>
                  </div>
                  <span className="text-xs font-bold uppercase tracking-widest">
                    Add Listing Photo
                  </span>
                </button>
              )}
            </div>

            {/* Card Content */}
            <div
              className={`p-5 transition-opacity duration-300 ${!image ? "opacity-50 grayscale" : "opacity-100"}`}
            >
              <div className="flex justify-between items-start mb-2">
                <div className="flex-1">
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => onTitleChange(e.target.value)}
                    placeholder="Untitled"
                    className="w-full bg-transparent border-none px-2 py-1 text-white text-lg font-bold focus:outline-none focus:ring-2 focus:ring-accent placeholder-white/50"
                  />
                </div>
                <div
                  className={`h-6 w-6 rounded-full flex items-center justify-center ${
                    activeType === "inventory"
                      ? "bg-primary/20 text-primary-glow"
                      : "bg-warning/20 text-warning"
                  }`}
                >
                  <span className="material-symbols-outlined text-[14px]">
                    {activeType === "inventory"
                      ? "inventory_2"
                      : "design_services"}
                  </span>
                </div>
              </div>
              <textarea
                value={description}
                onChange={(e) => onDescriptionChange(e.target.value)}
                placeholder="No description provided."
                className="w-full bg-transparent border-none p-0 text-xs text-text-muted placeholder-white/50 focus:ring-0 resize-none h-12"
              />
              <div className="flex items-center justify-between pt-4 border-t border-white/5">
                <div>
                  <p className="text-[10px] text-text-muted uppercase tracking-wider">
                    {unit}
                  </p>
                  <p className="text-lg font-mono font-bold text-white">
                    {price > 0 ? (
                      <Money amount={price} />
                    ) : (
                      <span className="font-sans text-sm font-medium text-text-muted">
                        No price yet
                      </span>
                    )}
                  </p>
                </div>
                <span className="text-xs font-bold text-white/50 bg-white/5 px-2 py-1 rounded capitalize">
                  {displayCategory}
                </span>
              </div>
            </div>
          </div>
        </div>

        {children}
      </div>
    </main>
  );
}
