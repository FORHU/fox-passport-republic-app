"use client";

import React, { useId } from "react";
import { EVENT_CATEGORIES } from "@/features/event/data/eventBuilderData";
import { countWords } from "@/features/event/utils/textStats";
import CancellationPolicyPicker from "@/shared/components/ui/CancellationPolicyPicker";
import { NewPinPrompt } from "./NewPinPrompt";
import { BookingWindowFields } from "./BookingWindowFields";
import { PackageBillingField } from "./PackageBillingField";
import { StyledSelect } from "@/shared/components/ui/StyledSelect";
import { CascadingLocationFields } from "@/shared/components/ui/CascadingLocationFields";
import {
  EVENT_DESCRIPTION_MAX,
  QUANTITY_MAX,
  descriptionError,
  nameError,
  quantityError,
} from "@/shared/lib/limits";
import DateTimePicker from "./DateTimePicker";

interface EventDetailsFormProps {
  eventTitle: string;
  description: string;
  category: string;
  categoryOther: string;
  date: string;
  location: string;
  targetCity?: string;
  targetState?: string;
  targetCountry?: string;
  maxAttendees: number;
  showGuide: boolean;
  cancellationPolicyId: string | null;
  onTitleChange: (title: string) => void;
  onDescriptionChange: (desc: string) => void;
  onCategoryChange: (cat: string) => void;
  onCategoryOtherChange: (cat: string) => void;
  onDateChange: (date: string) => void;
  onLocationChange: (loc: string) => void;
  onTargetCityChange?: (city: string) => void;
  onTargetStateChange?: (state: string) => void;
  onTargetCountryChange?: (country: string) => void;
  onLatLngChange?: (lat: number, lng: number) => void;
  onMaxAttendeesChange: (count: number) => void;
  onCancellationPolicyChange: (policyId: string | null) => void;
  onCloseGuide: () => void;
}

export function EventDetailsForm({
  eventTitle,
  description,
  category,
  categoryOther,
  date,
  targetCity = "",
  targetState = "",
  targetCountry = "",
  maxAttendees,
  showGuide,
  cancellationPolicyId,
  onTitleChange,
  onDescriptionChange,
  onCategoryChange,
  onCategoryOtherChange,
  onDateChange,
  onLocationChange,
  onTargetCityChange,
  onTargetStateChange,
  onTargetCountryChange,
  onLatLngChange,
  onMaxAttendeesChange,
  onCancellationPolicyChange,
  onCloseGuide,
}: EventDetailsFormProps) {
  const id = useId();
  const titleMsg = nameError(eventTitle);
  const attendeesMsg = quantityError(maxAttendees);
  const descriptionMsg = descriptionError(description, EVENT_DESCRIPTION_MAX);
  return (
    <div className="relative rounded-[2rem] overflow-hidden border border-white/10 bg-surface p-8">
      {/* Guide Banner */}
      {showGuide && (
        <div className="bg-accent/5 border border-accent/20 rounded-2xl p-4 flex items-start gap-4 relative mb-8">
          <div className="h-6 w-6 rounded-full bg-accent text-black flex items-center justify-center font-bold shrink-0 text-xs">
            i
          </div>
          <div>
            <h4 className="font-bold text-white text-sm mb-1">
              Welcome to the Studio
            </h4>
            <p className="text-xs text-text-muted">
              Fill out your <strong>Event Header</strong>. Upload at least{" "}
              <strong>5 images</strong>. Select the category.
            </p>
          </div>
          <button
            type="button"
            aria-label="Close the guide"
            onClick={onCloseGuide}
            className="absolute top-2 right-2 text-white/30 hover:text-white"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      <div className="space-y-8">
        {/* Title */}
        <div>
          <label
            htmlFor={`${id}-title`}
            className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block text-justify"
          >
            Event Title
          </label>
          <input
            id={`${id}-title`}
            type="text"
            value={eventTitle}
            onChange={(e) => onTitleChange(e.target.value)}
            placeholder="Enter your event title..."
            aria-invalid={!!titleMsg}
            className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-sm text-white placeholder-white/30 resize-none h-10 focus:border-accent/30 outline-none transition-colors"
          />
          {titleMsg && (
            <p role="alert" className="mt-1.5 text-[10px] text-red-400">
              {titleMsg}
            </p>
          )}
        </div>

        {/* Category - Moved below Title */}
        <div>
          <label
            id={`${id}-event-category-label`}
            htmlFor={`${id}-event-category`}
            className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block text-justify"
          >
            Event Category <span className="text-accent">*</span>
          </label>
          <div className="max-w-md">
            <StyledSelect
              id={`${id}-event-category`}
              labelledBy={`${id}-event-category-label`}
              value={category}
              onChange={onCategoryChange}
              options={EVENT_CATEGORIES}
              placeholder="Select Category..."
            />
          </div>
          {category === "Other" && (
            <input
              type="text"
              aria-label="Your event category"
              value={categoryOther}
              onChange={(e) => onCategoryOtherChange(e.target.value)}
              placeholder="Please specify the event category..."
              className="w-full max-w-md mt-2 bg-white/5 border border-white/5 rounded-xl p-4 text-sm text-white placeholder-white/30 focus:border-accent/30 outline-none transition-colors"
            />
          )}
          <p className="text-[10px] text-white/30 mt-1.5">
            Determines which category page and filters your event appears under.
          </p>
        </div>

        {/* When and Max Attendees share a row; the location gets a full-width
            row below, because its three selects need the room. */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="min-w-0">
            <label
              id={`${id}-when-label`}
              htmlFor={`${id}-when`}
              className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block"
            >
              When
            </label>
            <DateTimePicker
              id={`${id}-when`}
              labelledBy={`${id}-when-label`}
              value={date}
              onChange={onDateChange}
            />
          </div>
          <div className="min-w-0">
            <label
              htmlFor={`${id}-max`}
              className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block"
            >
              Max Attendees
            </label>
            <div className="flex items-center gap-2 bg-white/5 px-4 py-3 rounded-xl border border-white/5 focus-within:border-accent/30 transition-colors">
              <span className="material-symbols-outlined text-white/50 text-[18px]">
                groups
              </span>
              <input
                id={`${id}-max`}
                type="number"
                value={maxAttendees}
                onChange={(e) =>
                  onMaxAttendeesChange(parseInt(e.target.value) || 0)
                }
                placeholder="100"
                min="1"
                max={QUANTITY_MAX}
                aria-invalid={!!attendeesMsg}
                className="bg-transparent border-none p-0 text-sm text-white placeholder-white/30 focus:ring-0 w-full"
              />
            </div>
            {attendeesMsg && (
              <p role="alert" className="mt-1.5 text-[10px] text-red-400">
                {attendeesMsg}
              </p>
            )}
          </div>
        </div>

        {/* Per day or per event (api#858). Reads and writes the builder
            store itself. */}
        <PackageBillingField />

        {/* When booking opens: priority (verified Citizens), then public
            (api#675). Reads and writes the builder store itself. */}
        <BookingWindowFields />

        {/* Where — country → state → city, each locked until the one
            before it is picked. `location` stays the display string the
            listing shows ("City, State"). */}
        <CascadingLocationFields
          value={{
            country: targetCountry,
            state: targetState,
            city: targetCity,
          }}
          onChange={(next) => {
            onTargetCountryChange?.(next.country);
            onTargetStateChange?.(next.state);
            onTargetCityChange?.(next.city);
            onLocationChange(
              [next.city, next.state].filter(Boolean).join(", "),
            );
          }}
          onCoordinates={(lat, lng) => onLatLngChange?.(lat, lng)}
        />
        <NewPinPrompt />

        {/* Cancellation Policy */}
        <div className="max-w-xs">
          <CancellationPolicyPicker
            value={cancellationPolicyId}
            onChange={onCancellationPolicyChange}
          />
        </div>

        {/* Description */}
        <div>
          {(() => {
            const wordCount = countWords(description);
            const tooShort = wordCount < 100;
            const atLimit = wordCount >= 500;
            const borderColor = atLimit
              ? "border-red-500/60"
              : tooShort && wordCount > 0
                ? "border-yellow-500/40"
                : "border-white/5";
            const countColor = atLimit
              ? "text-red-400"
              : wordCount >= 450
                ? "text-yellow-400"
                : wordCount >= 100
                  ? "text-accent"
                  : "text-white/30";

            const handleChange = (
              e: React.ChangeEvent<HTMLTextAreaElement>,
            ) => {
              const val = e.target.value;
              if (countWords(val) > 500) return;
              onDescriptionChange(val);
            };

            return (
              <>
                <div className="flex items-center justify-between mb-2">
                  <label
                    htmlFor={`${id}-description`}
                    className="text-[10px] uppercase font-bold text-white/40 tracking-widest"
                  >
                    Description
                  </label>
                  <span
                    className={`text-[10px] font-bold tabular-nums ${countColor}`}
                  >
                    {wordCount} / 500 words{" "}
                    {tooShort && wordCount > 0
                      ? `· ${100 - wordCount} more to go`
                      : ""}
                  </span>
                </div>
                <textarea
                  id={`${id}-description`}
                  value={description}
                  onChange={handleChange}
                  placeholder="Describe the vibe, the music, the crowd... (100–500 words)"
                  className={`w-full bg-white/5 border ${borderColor} rounded-xl p-4 text-sm text-white placeholder-white/30 resize-none h-52 focus:border-accent/30 outline-none transition-colors`}
                />
                {descriptionMsg && (
                  <p role="alert" className="mt-1.5 text-[10px] text-red-400">
                    {descriptionMsg}
                  </p>
                )}
                {tooShort && wordCount > 0 && (
                  <p className="mt-1.5 text-[10px] text-yellow-400/80">
                    Minimum 100 words required to publish.
                  </p>
                )}
              </>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
