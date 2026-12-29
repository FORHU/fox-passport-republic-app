"use client";

import React, { useId } from "react";
import {
  CategoryItem,
  CONDITIONS,
  INVENTORY_UNITS,
  ListingType,
  SERVICE_UNITS,
} from "@/shared/data/listingBuilderData";
import { LISTING_LABELS, type ListingLabels } from "./listingLabels";

import { PRICE_MAX, priceError } from "@/shared/lib/limits";
import CancellationPolicyPicker from "@/shared/components/ui/CancellationPolicyPicker";
import { StyledSelect } from "@/shared/components/ui/StyledSelect";
import { CascadingLocationFields } from "@/shared/components/ui/CascadingLocationFields";
import { geocodeCountryCenter } from "@/shared/lib/geocoding";
import { currencySymbol } from "@/shared/lib/currency";

interface ListingSidebarProps {
  activeType: ListingType;
  /** Overrides the Studio wording, e.g. the Gig Studio. */
  labels?: ListingLabels;
  categories: CategoryItem[];
  currentStatuses: readonly string[];
  category: string;
  customCategory: string;
  condition: string;
  price: number;
  unit: string;
  status: string;
  city?: string;
  state?: string;
  country?: string;
  cancellationPolicyId: string | null;
  onCategorySelect: (catId: string) => void;
  onCustomCategoryChange: (cat: string) => void;
  onConditionChange: (cond: string) => void;
  onPriceChange: (price: number) => void;
  onUnitChange: (unit: string) => void;
  onStatusChange: (status: string) => void;
  onCityChange?: (city: string) => void;
  onStateChange?: (state: string) => void;
  onCountryChange?: (country: string) => void;
  onLatLngChange?: (lat: number, lng: number) => void;
  onCancellationPolicyChange: (policyId: string | null) => void;
}

export function ListingSidebar({
  activeType,
  labels: labelsProp,
  categories,
  currentStatuses,
  category,
  customCategory,
  condition,
  price,
  unit,
  status,
  city = "",
  state: _state = "",
  country = "",
  cancellationPolicyId,
  onCategorySelect,
  onCustomCategoryChange,
  onConditionChange,
  onPriceChange,
  onUnitChange,
  onStatusChange,
  onCityChange = () => {},
  onStateChange: _onStateChange = () => {},
  onCountryChange = () => {},
  onLatLngChange = () => {},
  onCancellationPolicyChange,
}: ListingSidebarProps) {
  const fieldId = useId();
  const labels = labelsProp ?? LISTING_LABELS[activeType];
  const units = activeType === "inventory" ? INVENTORY_UNITS : SERVICE_UNITS;
  const priceMsg = priceError(price);

  return (
    <aside className="w-full lg:w-80 shrink-0 border-b lg:border-b-0 lg:border-r border-white/5 bg-surface flex flex-col relative z-10">
      <div className="p-4 sm:p-6 border-b border-white/5">
        <h3 className="font-display font-bold text-lg text-white mb-1">
          Details
        </h3>
        <p className="text-xs text-text-muted">
          Define your {labels.lowerNoun}
        </p>
      </div>

      {/* Its own scroller only beside the preview (lg+); stacked, the page scrolls. */}
      <div className="lg:flex-1 lg:overflow-y-auto p-4 sm:p-6 space-y-6 custom-scrollbar">
        {/* Category Selection */}
        <div>
          <span
            id={`${fieldId}-category-label`}
            className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-3 block"
          >
            Category
          </span>
          <div
            role="group"
            aria-labelledby={`${fieldId}-category-label`}
            className="grid grid-cols-2 gap-2"
          >
            {categories.map((cat) => (
              <button
                key={cat.id}
                onClick={() => onCategorySelect(cat.id)}
                className={`p-3 rounded-xl border flex flex-col items-center justify-center gap-2 transition-all ${
                  category === cat.id
                    ? "border-accent bg-accent/10 text-white"
                    : "border-white/10 bg-white/5 text-text-muted hover:text-white hover:bg-white/10"
                }`}
              >
                <span className="material-symbols-outlined text-[20px]">
                  {cat.icon}
                </span>
                <span className="text-[10px] font-bold">{cat.label}</span>
              </button>
            ))}
          </div>
          {category === "other" && (
            <div className="mt-3">
              <label
                htmlFor={`${fieldId}-specify-category`}
                className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-1.5 block"
              >
                Specify Category
              </label>
              <input
                id={`${fieldId}-specify-category`}
                type="text"
                value={customCategory}
                onChange={(e) => onCustomCategoryChange(e.target.value)}
                placeholder={
                  activeType === "inventory"
                    ? "e.g. Vintage Camera"
                    : "e.g. Makeup Artist"
                }
                autoFocus
                className="w-full bg-white/5 border border-white/5 rounded-xl p-4 text-sm text-white placeholder-white/30 focus:border-accent/30 outline-none transition-colors"
              />
            </div>
          )}
        </div>

        {/* Condition (Inventory only) */}
        {activeType === "inventory" && (
          <div>
            <span
              id={`${fieldId}-condition-label`}
              className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-3 block"
            >
              Condition
            </span>
            <div
              role="group"
              aria-labelledby={`${fieldId}-condition-label`}
              className="flex flex-wrap gap-2"
            >
              {CONDITIONS.map((cond) => (
                <button
                  key={cond}
                  onClick={() => onConditionChange(cond)}
                  className={`px-4 py-2 rounded-lg border text-xs font-bold capitalize transition-all ${
                    condition === cond
                      ? "border-accent bg-accent/10 text-accent"
                      : "border-white/10 bg-white/5 text-white/60 hover:text-white hover:border-white/20"
                  }`}
                >
                  {cond}
                </button>
              ))}
            </div>
          </div>
        )}
        {/* Pricing */}
        <div>
          <label
            htmlFor={`${fieldId}-base-pricing`}
            className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-3 block"
          >
            Base Pricing
          </label>
          <div className="space-y-3">
            <div className="relative flex items-center">
              <span className="absolute left-4 text-white/30 text-sm">
                {currencySymbol()}
              </span>
              <input
                id={`${fieldId}-base-pricing`}
                type="number"
                value={price || ""}
                onChange={(e) => onPriceChange(parseFloat(e.target.value) || 0)}
                placeholder="0"
                min="0"
                max={PRICE_MAX}
                step="0.01"
                aria-invalid={!!priceMsg}
                className="w-full bg-white/5 border border-white/5 rounded-xl py-4 pl-10 pr-16 text-sm text-white placeholder-white/30 focus:border-accent/30 outline-none font-mono transition-colors [appearance:textfield] [&::-webkit-outer-spin-button]:appearance-none [&::-webkit-inner-spin-button]:appearance-none"
              />
              <div className="absolute right-2 flex flex-col gap-0.5">
                <button
                  type="button"
                  onClick={() => onPriceChange(price + 100)}
                  className="h-4 w-6 rounded bg-white/10 flex items-center justify-center text-white/50 hover:bg-accent/20 hover:text-accent transition-colors"
                >
                  <span className="material-symbols-outlined text-[12px]">
                    expand_less
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => onPriceChange(Math.max(0, price - 100))}
                  className="h-4 w-6 rounded bg-white/10 flex items-center justify-center text-white/50 hover:bg-accent/20 hover:text-accent transition-colors"
                >
                  <span className="material-symbols-outlined text-[12px]">
                    expand_more
                  </span>
                </button>
              </div>
            </div>
            {priceMsg && (
              <p role="alert" className="text-[10px] text-red-400">
                {priceMsg}
              </p>
            )}
            <span id={`${fieldId}-unit-label`} className="sr-only">
              Price unit
            </span>
            <StyledSelect
              id={`${fieldId}-unit`}
              labelledBy={`${fieldId}-unit-label`}
              value={unit}
              onChange={onUnitChange}
              options={units as readonly string[] as string[]}
              className="py-4"
            />
          </div>
        </div>

        {/* Cancellation Policy */}
        <div>
          <CancellationPolicyPicker
            value={cancellationPolicyId}
            onChange={onCancellationPolicyChange}
          />
        </div>

        {/* Location — Country, then City (locked until a country is picked),
            from the shared cascading picker. Listings store no state. */}
        <CascadingLocationFields
          value={{ country, state: "", city }}
          withState={false}
          className="grid grid-cols-1 gap-3"
          onChange={(next, { countryCode: code }) => {
            if (next.country !== country) {
              if (code) {
                geocodeCountryCenter(code).then((center) => {
                  if (center) onLatLngChange(center[1], center[0]);
                });
              }
              onCountryChange(next.country);
            }
            onCityChange(next.city);
          }}
          onCoordinates={(lat, lng) => onLatLngChange(lat, lng)}
        />

        {/* Status */}
        <div>
          <span
            id={`${fieldId}-initial-status-label`}
            className="text-[10px] uppercase font-bold text-white/40 tracking-widest mb-3 block"
          >
            Initial Status
          </span>
          <div
            role="group"
            aria-labelledby={`${fieldId}-initial-status-label`}
            className="space-y-2"
          >
            {currentStatuses.map((s) => (
              <label
                key={s}
                // `relative` keeps the sr-only (absolute) radio inside the
                // scrolling list. Without it the radio sits against the aside,
                // overflows the studio row, and focusing it scrolls that
                // overflow-hidden row out of reach (#406).
                className={`relative flex items-center justify-between p-3 rounded-xl border cursor-pointer transition-all ${
                  status === s
                    ? "bg-white/10 border-white/20"
                    : "bg-white/5 border-white/5 hover:bg-white/10"
                }`}
              >
                <span className="text-sm font-medium capitalize text-white">
                  {s}
                </span>
                <div
                  className={`h-5 w-5 rounded-full border-2 flex items-center justify-center transition-all ${
                    status === s
                      ? "border-[#A3A8F5] bg-[#A3A8F5]"
                      : "border-white/30 bg-transparent"
                  }`}
                >
                  {status === s && (
                    <div className="h-2 w-2 rounded-full bg-white" />
                  )}
                </div>
                <input
                  type="radio"
                  name="status"
                  className="sr-only"
                  checked={status === s}
                  onChange={() => onStatusChange(s)}
                />
              </label>
            ))}
          </div>
        </div>
      </div>
    </aside>
  );
}
