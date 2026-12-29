"use client";

import React, { useRef, useCallback, useId } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  GalleryItem,
  VENUE_TYPES,
} from "@/features/venue/data/venueBuilderData";
import CancellationPolicyPicker from "@/shared/components/ui/CancellationPolicyPicker";
import { StyledSelect } from "@/shared/components/ui/StyledSelect";
import { CascadingLocationFields } from "@/shared/components/ui/CascadingLocationFields";
import {
  geocodeCountryCenter,
  geocodePlace,
  type GeoMatch,
} from "@/shared/lib/geocoding";
import { fetchBarangays } from "@/shared/api/geo";
import { LocationMap } from "@/shared/components/ui/LocationMap";
import type { CoverageArea } from "@/features/venue/types/venue";
import { CoverageAreaPicker } from "./CoverageAreaPicker";
import { UPLOAD_ACCEPT } from "@/shared/lib/uploadRules";
import {
  LONG_DESCRIPTION_MAX,
  descriptionError,
  nameError,
  quantityError,
} from "@/shared/lib/limits";

interface VenueDetailsFormProps {
  venueName: string;
  description: string;
  venueType: string;
  venueTypeOther: string;
  capacity: string;
  location: string;
  city: string;
  state: string;
  district: string;
  country: string;
  lat?: number | null;
  lng?: number | null;
  boundary?: [number, number][] | null;
  coverageArea?: CoverageArea | null;
  onCoverageAreaChange?: (area: CoverageArea | null) => void;
  excludeVenueId?: string;
  gallery: GalleryItem[];
  showGuide: boolean;
  cancellationPolicyId: string | null;
  cancellationType?: "Flexible" | "Non-Refundable" | "";
  onCancellationTypeChange?: (type: "Flexible" | "Non-Refundable" | "") => void;
  flexibleRefundPercent?: number;
  onRefundPercentChange?: (val: number) => void;
  flexibleRefundHours?: number;
  onRefundHoursChange?: (val: number) => void;
  onNameChange: (name: string) => void;
  onDescriptionChange: (desc: string) => void;
  onTypeChange: (type: string) => void;
  onTypeOtherChange: (type: string) => void;
  onCapacityChange: (cap: string) => void;
  onLocationChange: (loc: string) => void;
  onCityChange: (city: string) => void;
  onStateChange: (state: string) => void;
  onDistrictChange: (district: string) => void;
  onCountryChange: (country: string) => void;
  onLatLngChange?: (lat: number, lng: number) => void;
  onBoundaryChange?: (boundary: [number, number][] | null) => void;
  onCancellationPolicyChange: (policyId: string | null) => void;
  onAddImage: (files: File[]) => void;
  onRemoveImage: (id: string) => void;
  onCloseGuide: () => void;
}

export function VenueDetailsForm({
  venueName,
  description,
  venueType,
  venueTypeOther: _venueTypeOther,
  capacity,
  location,
  city,
  state,
  district,
  country,
  lat = null,
  lng = null,
  boundary = null,
  coverageArea = null,
  onCoverageAreaChange = () => {},
  excludeVenueId: _excludeVenueId,
  gallery,
  showGuide,
  cancellationPolicyId,
  cancellationType,
  onCancellationTypeChange,
  flexibleRefundPercent,
  onRefundPercentChange,
  flexibleRefundHours,
  onRefundHoursChange,
  onNameChange,
  onDescriptionChange,
  onTypeChange,
  onTypeOtherChange: _onTypeOtherChange,
  onCapacityChange,
  onLocationChange,
  onCityChange,
  onStateChange,
  onDistrictChange,
  onCountryChange,
  onLatLngChange = () => {},
  onBoundaryChange: _onBoundaryChange = () => {},
  onCancellationPolicyChange,
  onAddImage,
  onRemoveImage,
  onCloseGuide,
}: VenueDetailsFormProps) {
  const fieldId = useId();
  const fileInputRef = useRef<HTMLInputElement>(null);
  const isPhilippines = /^philippines$/i.test(country.trim());
  const nameMsg = nameError(venueName);
  const capacityMsg = quantityError(capacity);
  const descriptionMsg = descriptionError(description, LONG_DESCRIPTION_MAX);

  const barangays = useQuery({
    queryKey: ["geo", "barangays", state, city],
    queryFn: () => fetchBarangays("PH", state, city),
    enabled: isPhilippines && !!state && !!city,
    staleTime: Infinity,
  });

  /**
   * Move the map to the most specific place picked, each level searched
   * inside the one above it, so "Baguio" in Benguet cannot land on a
   * same-named place elsewhere.
   */
  const locate = useCallback(
    async (code: string, prov?: string, town?: string, brgy?: string) => {
      const show = (hit: GeoMatch | null) => {
        if (hit) onLatLngChange(hit.center[1], hit.center[0]);
      };
      // Countries without states go straight to the city.
      const province = prov ? await geocodePlace(prov, code, "region") : null;
      if (!town) return show(province);
      const townName = town.replace(/^city of /i, "");
      const townHit =
        (await geocodePlace(
          townName,
          code,
          "place,locality,district",
          province?.bbox,
        )) ?? province;
      if (!brgy) return show(townHit);
      show(
        (await geocodePlace(
          `${brgy}, ${townName}`,
          code,
          "neighborhood,locality,place",
          townHit?.bbox ?? province?.bbox,
        )) ?? townHit,
      );
    },
    [onLatLngChange],
  );

  const openFilePicker = useCallback(() => {
    fileInputRef.current?.click();
  }, []);

  const handleFileChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const files = Array.from(e.target.files || []);
      if (files.length > 0) {
        onAddImage(files);
      }
      e.target.value = "";
    },
    [onAddImage],
  );

  return (
    <>
      {/* Guide Banner */}
      {showGuide && (
        <div className="bg-accent/5 border border-accent/20 rounded-2xl p-4 flex items-start gap-4 relative">
          <div className="h-6 w-6 rounded-full bg-accent text-black flex items-center justify-center font-bold shrink-0 text-xs">
            i
          </div>
          <div>
            <h4 className="font-bold text-white text-sm mb-1">Venue Builder</h4>
            <p className="text-xs text-text-muted">
              Drag <strong>included features</strong> to &quot;Standard
              Features&quot; and <strong>extras</strong> to &quot;Monetized
              Add-ons&quot; — or tap Included / Add-on on a resource.
            </p>
          </div>
          <button
            onClick={onCloseGuide}
            className="absolute top-2 right-2 text-white/30 hover:text-white"
          >
            <span className="material-symbols-outlined text-[16px]">close</span>
          </button>
        </div>
      )}

      {/* Form */}
      <div className="relative rounded-[2rem] overflow-hidden border border-white/10 bg-surface p-8">
        <div className="space-y-8">
          <div className="space-y-6">
            {/* Venue Name */}
            <div>
              <label
                htmlFor={`${fieldId}-venue-name`}
                className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block"
              >
                Venue Name
              </label>
              <div className="flex items-center gap-2 bg-white/5 px-4 py-3 rounded-xl border border-white/5">
                <span className="material-symbols-outlined text-white/50 text-[18px]">
                  badge
                </span>
                <input
                  id={`${fieldId}-venue-name`}
                  type="text"
                  value={venueName}
                  onChange={(e) => onNameChange(e.target.value)}
                  placeholder="Enter venue name..."
                  aria-invalid={!!nameMsg}
                  className="bg-transparent border-none p-0 text-sm text-white placeholder-white/30 focus:ring-0 w-full"
                />
              </div>
              {nameMsg && (
                <p role="alert" className="mt-1.5 text-[10px] text-red-400">
                  {nameMsg}
                </p>
              )}
            </div>

            {/* Type & Capacity */}
            <div className="flex gap-4">
              <div className="flex-1">
                <label
                  id={`${fieldId}-type-label`}
                  htmlFor={`${fieldId}-type`}
                  className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block"
                >
                  Type
                </label>
                <StyledSelect
                  id={`${fieldId}-type`}
                  labelledBy={`${fieldId}-type-label`}
                  value={venueType}
                  onChange={onTypeChange}
                  options={VENUE_TYPES}
                  placeholder="Select..."
                />
              </div>
              <div className="flex-1">
                <label
                  htmlFor={`${fieldId}-capacity`}
                  className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block"
                >
                  Capacity
                </label>
                <div className="flex items-center gap-2 bg-white/5 px-4 py-3 rounded-xl border border-white/5">
                  <span className="material-symbols-outlined text-white/50 text-[18px]">
                    groups
                  </span>
                  <input
                    id={`${fieldId}-capacity`}
                    value={capacity}
                    onChange={(e) => onCapacityChange(e.target.value)}
                    placeholder="e.g. 200"
                    inputMode="numeric"
                    aria-invalid={!!capacityMsg}
                    className="bg-transparent border-none p-0 text-sm text-white placeholder-white/30 focus:ring-0 w-full"
                  />
                </div>
                {capacityMsg && (
                  <p role="alert" className="mt-1.5 text-[10px] text-red-400">
                    {capacityMsg}
                  </p>
                )}
              </div>
            </div>

            {/* Address */}
            <div>
              <label
                htmlFor={`${fieldId}-address`}
                className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block"
              >
                Address
              </label>
              <div className="flex items-center gap-2 bg-white/5 px-4 py-3 rounded-xl border border-white/5">
                <span className="material-symbols-outlined text-white/50 text-[18px]">
                  location_on
                </span>
                <input
                  id={`${fieldId}-address`}
                  value={location}
                  onChange={(e) => onLocationChange(e.target.value)}
                  placeholder="Full address..."
                  className="bg-transparent border-none p-0 text-sm text-white placeholder-white/30 focus:ring-0 w-full"
                />
              </div>
            </div>

            {/* Country → State → City, each locked until the one before it is
                picked (shared/components/ui/CascadingLocationFields). Each new
                pick also recentres the map on it. */}
            <CascadingLocationFields
              value={{ country, state, city }}
              strict
              suggestCities
              onChange={(next, { countryCode: code }) => {
                if (code && next.country !== country) {
                  geocodeCountryCenter(code).then((center) => {
                    if (center) onLatLngChange(center[1], center[0]);
                  });
                } else if (
                  code &&
                  (next.state || next.city) &&
                  (next.state !== state || next.city !== city)
                ) {
                  locate(code, next.state || undefined, next.city || undefined);
                }
                // A barangay belongs to one city; a new city clears it.
                if (next.city !== city || next.state !== state) {
                  onDistrictChange("");
                }
                onCountryChange(next.country);
                onStateChange(next.state);
                onCityChange(next.city);
              }}
              onCoordinates={(lat, lng) => onLatLngChange(lat, lng)}
            />

            {/* Barangay in the Philippines - required, from the official
                PSGC list for the chosen city. District elsewhere, optional. */}
            <div>
              <label
                id={`${fieldId}-district-label`}
                htmlFor={`${fieldId}-district`} className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block">
                {isPhilippines ? "Barangay *" : "District"}
              </label>
              {isPhilippines ? (
                <StyledSelect
                  key={`${state}-${city}`}
                  id={`${fieldId}-district`}
                  labelledBy={`${fieldId}-district-label`}
                  value={district}
                  options={barangays.data ?? []}
                  onChange={(brgy) => {
                    onDistrictChange(brgy);
                    locate("PH", state, city, brgy);
                  }}
                  disabled={!city || barangays.isLoading}
                  placeholder={
                    !city
                      ? "Pick a city first"
                      : barangays.isLoading
                        ? "Loading barangays..."
                        : "Select barangay..."
                  }
                />
              ) : (
                <div className="flex items-center gap-2 bg-white/5 px-4 py-3 rounded-xl border border-white/5">
                  <input
                    id={`${fieldId}-district`}
                    value={district}
                    onChange={(e) => onDistrictChange(e.target.value)}
                    placeholder="Optional"
                    className="bg-transparent border-none p-0 text-sm text-white placeholder-white/30 focus:ring-0 w-full"
                  />
                </div>
              )}
            </div>

            {/* Location Preview */}
            {lat != null && lng != null && (
              <div>
                <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-2 block">
                  Location Preview
                </span>
                <LocationMap
                  lat={lat}
                  lng={lng}
                  boundary={boundary}
                  className="h-64 w-full rounded-2xl overflow-hidden border border-white/10"
                />
              </div>
            )}

            {/* How far the venue serves, in place of a drawn area (mobile#498). */}
            <CoverageAreaPicker
              value={coverageArea}
              onChange={onCoverageAreaChange}
            />

            {/* Cancellation Policy */}
            <div className="max-w-md">
              <CancellationPolicyPicker
                value={cancellationPolicyId}
                onChange={onCancellationPolicyChange}
                cancellationType={cancellationType}
                onTypeChange={onCancellationTypeChange}
                flexibleRefundPercent={flexibleRefundPercent}
                onRefundPercentChange={onRefundPercentChange}
                flexibleRefundHours={flexibleRefundHours}
                onRefundHoursChange={onRefundHoursChange}
              />
            </div>

            {/* Description */}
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
                placeholder="Describe the venue..."
                aria-invalid={!!descriptionMsg}
                className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-sm text-white placeholder-white/30 resize-none h-32"
              />
              {descriptionMsg && (
                <p role="alert" className="mt-1.5 text-[10px] text-red-400">
                  {descriptionMsg}
                </p>
              )}
            </div>

            {/* Gallery Section */}
            <div>
              <input
                ref={fileInputRef}
                type="file"
                accept={UPLOAD_ACCEPT.image}
                multiple
                className="hidden"
                onChange={handleFileChange}
              />

              <div className="flex justify-between items-end mb-4">
                <div>
                  <span className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-1 block">
                    Gallery
                  </span>
                  <p className="text-[10px] text-text-muted">
                    Upload unique photos of your venue
                  </p>
                </div>
                <button
                  type="button"
                  onClick={openFilePicker}
                  className="text-[10px] font-bold text-accent hover:underline flex items-center gap-1"
                >
                  <span className="material-symbols-outlined text-[14px]">
                    add_a_photo
                  </span>
                  Upload
                </button>
              </div>

              {/* Gallery Grid */}
              <div className="grid grid-cols-2 md:grid-cols-4 gap-4 h-auto">
                {gallery.length > 0 ? (
                  <>
                    {gallery.map((img, idx) => (
                      <div
                        key={img.id}
                        className="relative aspect-video rounded-xl overflow-hidden border border-white/10 group bg-white/5"
                      >
                        {idx === 0 && (
                          <div className="absolute top-2 left-2 z-10 bg-accent text-black text-[9px] font-bold px-2 py-0.5 rounded">
                            Cover
                          </div>
                        )}
                        <img
                          src={img.url}
                          className="w-full h-full object-cover"
                          alt={img.caption || `Gallery image ${idx + 1}`}
                        />
                        <button
                          type="button"
                          onClick={() => onRemoveImage(img.id)}
                          className="absolute top-2 right-2 p-1.5 bg-black/50 rounded-full opacity-0 group-hover:opacity-100 hover:bg-red-500 transition-all"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            close
                          </span>
                        </button>
                      </div>
                    ))}
                    {gallery.length < 12 && (
                      <button
                        type="button"
                        onClick={openFilePicker}
                        className="aspect-video border-2 border-dashed border-white/10 rounded-xl flex flex-col items-center justify-center text-white/20 hover:text-white hover:border-accent/40 hover:bg-white/5 transition-colors gap-1"
                      >
                        <span className="material-symbols-outlined text-xl">
                          add_photo_alternate
                        </span>
                        <span className="text-[9px] font-bold uppercase tracking-wider">
                          Add More
                        </span>
                      </button>
                    )}
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={openFilePicker}
                    className="col-span-full h-40 border-2 border-dashed border-white/10 rounded-2xl flex flex-col items-center justify-center text-white/20 hover:text-white hover:border-accent/40 hover:bg-white/5 transition-colors"
                  >
                    <span className="material-symbols-outlined text-3xl mb-2">
                      add_a_photo
                    </span>
                    <span className="text-[10px] font-bold uppercase tracking-wider">
                      Upload Photos from Device
                    </span>
                    <span className="text-[9px] text-white/20 mt-1">
                      Supports JPG, PNG, WEBP · Max 12 photos
                    </span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}
