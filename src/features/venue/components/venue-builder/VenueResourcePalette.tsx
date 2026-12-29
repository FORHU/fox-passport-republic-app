"use client";

import React, { useId } from "react";
import {
  RESOURCE_CATEGORIES,
  ResourceItem,
} from "@/features/venue/data/venueBuilderData";
import { Money } from "@/shared/components/ui/Money";
import { currencySymbol } from "@/shared/lib/currency";
import { UPLOAD_ACCEPT } from "@/shared/lib/uploadRules";

interface VenueResourcePaletteProps {
  activeCategory: string;
  searchQuery: string;
  filteredResources: ResourceItem[];
  catalogItems?: string[];
  newItem: {
    name: string;
    value: string;
    desc: string;
    image?: string;
    file?: File;
  };
  currentCategoryLabel: string;
  onCategoryChange: (catId: string) => void;
  onSearchChange: (query: string) => void;
  onNewItemChange: (item: {
    name: string;
    value: string;
    desc: string;
    image?: string;
    file?: File;
  }) => void;
  onAddCustomItem: () => void;
  onAddCatalogItem?: (name: string) => void;
  onRemoveResource: (category: string, id: string) => void;
  onUpdateResource?: (
    category: string,
    id: string,
    updates: Partial<ResourceItem>,
  ) => void;
  onDragStart: (e: React.DragEvent, item: ResourceItem) => void;
  /** Tap-to-add into a zone — the only way in on touch screens. */
  onAddTo?: (item: ResourceItem, zone: "included" | "addon") => void;
  onAddPolicy?: (item: ResourceItem) => void;
}

export function VenueResourcePalette({
  activeCategory,
  searchQuery,
  filteredResources,
  catalogItems,
  newItem,
  currentCategoryLabel,
  onCategoryChange,
  onSearchChange,
  onNewItemChange,
  onAddCustomItem,
  onAddCatalogItem,
  onRemoveResource,
  onUpdateResource,
  onDragStart,
  onAddTo,
  onAddPolicy,
}: VenueResourcePaletteProps) {
  const fieldId = useId();
  const fileInputRef = React.useRef<HTMLInputElement>(null);
  const [editingId, setEditingId] = React.useState<string | null>(null);
  const [editName, setEditName] = React.useState("");
  const [editValue, setEditValue] = React.useState("");

  const handlePhotoChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const url = URL.createObjectURL(file);
      onNewItemChange({ ...newItem, file, image: url });
    }
  };

  const removePhoto = () => {
    if (newItem.image) URL.revokeObjectURL(newItem.image);
    onNewItemChange({ ...newItem, file: undefined, image: "" });
  };

  return (
    <>
      {/* Category Navigation */}
      <nav className="w-16 sm:w-20 md:w-24 shrink-0 bg-surface border-r border-white/5 flex flex-col items-center py-4 sm:py-6 gap-3 sm:gap-6 overflow-y-auto hide-scrollbar z-20">
        {RESOURCE_CATEGORIES.map((cat) => (
          <button
            key={cat.id}
            onClick={() => onCategoryChange(cat.id)}
            className={`flex flex-col items-center justify-center w-12 h-12 sm:w-16 sm:h-16 rounded-xl transition-all ${
              activeCategory === cat.id
                ? "bg-accent text-black font-bold scale-105"
                : "text-text-muted hover:text-white hover:bg-white/5"
            }`}
          >
            <span className="material-symbols-outlined text-[22px] sm:text-[28px] mb-0.5 sm:mb-1">
              {cat.icon}
            </span>
            <span className="text-[8px] sm:text-[9px] uppercase tracking-wider truncate max-w-[48px] sm:max-w-none text-center">
              {cat.label}
            </span>
          </button>
        ))}
      </nav>

      {/* Resource List */}
      <aside className="w-full sm:w-72 md:w-80 shrink-0 border-r border-white/5 bg-surface flex flex-col relative z-10">
        <div className="p-6 pb-2">
          <h3 className="font-display font-bold text-lg text-white mb-1">
            {currentCategoryLabel}
          </h3>
          <p className="text-xs text-text-muted">
            Drag or tap to add features to your venue
          </p>
        </div>

        <div className="px-6 pb-4 space-y-4 pt-2">
          <div className="bg-surface-raised border border-white/10 rounded-xl p-4 shadow-xl overflow-hidden">
            <div className="flex justify-between items-center mb-4">
              <span className="text-[10px] font-bold text-accent uppercase tracking-[0.2em]">
                Add {currentCategoryLabel} Item
              </span>
            </div>
            <div className="space-y-3">
              <input
                type="file"
                ref={fileInputRef}
                onChange={handlePhotoChange}
                accept={UPLOAD_ACCEPT.image}
                className="hidden"
              />

              <div className="flex items-start gap-3">
                {/* Photo Upload Area - Hidden for Staffing and Policies */}
                {activeCategory !== "staff" && activeCategory !== "rules" && (
                  <div className="relative group shrink-0">
                    {newItem.image ? (
                      <div className="relative w-16 h-16 rounded-lg overflow-hidden border border-white/10">
                        <img
                          src={newItem.image}
                          alt="preview"
                          className="w-full h-full object-cover"
                        />
                        <button
                          onClick={removePhoto}
                          className="absolute top-0 right-0 p-0.5 bg-black/60 text-white rounded-bl-lg opacity-0 group-hover:opacity-100 transition-opacity"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            close
                          </span>
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => fileInputRef.current?.click()}
                        className="w-16 h-16 rounded-lg border-2 border-dashed border-white/5 flex flex-col items-center justify-center text-white/20 hover:text-accent hover:border-accent/40 bg-black/20 transition-all group"
                      >
                        <span className="material-symbols-outlined text-lg">
                          add_a_photo
                        </span>
                        <span className="text-[8px] uppercase font-bold mt-1">
                          Photo
                        </span>
                      </button>
                    )}
                  </div>
                )}

                <div className="flex-1 space-y-3">
                  <div className="space-y-1">
                    <label
                      htmlFor={`${fieldId}-name`}
                      className="text-[9px] uppercase text-white/40 font-bold ml-1"
                    >
                      Name
                    </label>
                    <input
                      id={`${fieldId}-name`}
                      type="text"
                      placeholder={
                        activeCategory === "staff"
                          ? "e.g. Concierge"
                          : activeCategory === "rules"
                            ? "e.g. No Smoking"
                            : "e.g. Deluxe Room"
                      }
                      value={newItem.name}
                      onChange={(e) =>
                        onNewItemChange({ ...newItem, name: e.target.value })
                      }
                      className="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2 text-xs text-white focus:border-accent outline-none transition-colors"
                    />
                  </div>

                  {activeCategory !== "rules" && (
                    <div className="space-y-1">
                      <label htmlFor={`${fieldId}-item-value`} className="text-[9px] uppercase text-white/40 font-bold ml-1">
                        Value ({currencySymbol()})
                      </label>
                      <input id={`${fieldId}-item-value`}
                        type="number"
                        placeholder="0"
                        value={newItem.value}
                        onChange={(e) =>
                          onNewItemChange({ ...newItem, value: e.target.value })
                        }
                        className="w-full bg-black/30 border border-white/5 rounded-lg px-3 py-2 text-xs text-white focus:border-accent outline-none transition-colors"
                      />
                    </div>
                  )}
                </div>
              </div>
              <button
                onClick={onAddCustomItem}
                disabled={!newItem.name}
                className="w-full bg-accent text-black font-bold text-xs py-2.5 rounded-lg disabled:opacity-30 disabled:grayscale transition-all active:scale-[0.98] mt-2 shadow-[0_4px_15px_rgba(196,232,90,0.2)]"
              >
                Add to List
              </button>
            </div>
          </div>

          <div className="relative">
            <span className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted material-symbols-outlined text-[18px]">
              search
            </span>
            <input
              type="text"
              placeholder="Search items..."
              value={searchQuery}
              onChange={(e) => onSearchChange(e.target.value)}
              className="w-full bg-surface-raised/50 border border-white/5 rounded-xl py-2 pl-10 pr-4 text-xs text-white focus:border-accent outline-none placeholder:text-white/10"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto px-6 pb-6 space-y-3 custom-scrollbar">
          {filteredResources.map((item) => (
            <div
              key={item.id}
              draggable
              onDragStart={(e) => onDragStart(e, item)}
              className="group bg-surface-raised hover:bg-surface-raised border border-white/5 hover:border-white/10 rounded-2xl p-4 cursor-grab relative"
            >
              <div className="flex gap-4">
                <div className="h-12 w-12 rounded-xl bg-black/40 flex items-center justify-center overflow-hidden shrink-0 border border-white/5">
                  {item.image ? (
                    <img
                      src={item.image}
                      alt={item.name}
                      className="w-full h-full object-cover"
                    />
                  ) : (
                    <span className="material-symbols-outlined text-[24px] text-white/30">
                      {item.icon}
                    </span>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  {editingId === item.id ? (
                    <div
                      className="space-y-2 mb-2"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <input
                        type="text"
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        placeholder="Item name"
                        className="w-full bg-black/40 border border-white/20 rounded px-2 py-1 text-xs text-white focus:border-accent outline-none"
                      />
                      {item.category !== "rules" && (
                        <input
                          type="number"
                          value={editValue}
                          onChange={(e) => setEditValue(e.target.value)}
                          placeholder="Price"
                          className="w-full bg-black/40 border border-white/20 rounded px-2 py-1 text-xs text-white focus:border-accent outline-none font-mono"
                        />
                      )}
                      <div className="flex gap-1.5 justify-end">
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="px-2 py-0.5 rounded bg-white/10 hover:bg-white/20 text-[10px] text-white/70"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            if (editName.trim()) {
                              onUpdateResource?.(activeCategory, item.id, {
                                name: editName.trim(),
                                value: Number(editValue) || 0,
                              });
                            }
                            setEditingId(null);
                          }}
                          className="px-2 py-0.5 rounded bg-accent text-black font-bold text-[10px]"
                        >
                          Save
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex justify-between items-center">
                        <h4 className="font-bold text-white text-sm truncate pr-2">
                          {item.name}
                        </h4>
                        <div className="flex flex-row items-center gap-1.5">
                          {item.category !== "rules" && (
                            <span className="text-xs text-accent font-bold font-mono">
                              <Money amount={item.value} />
                            </span>
                          )}
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setEditingId(item.id);
                              setEditName(item.name);
                              setEditValue(String(item.value));
                            }}
                            className="text-white/20 hover:text-accent p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-all"
                            title="Edit preset name and price"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              edit
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onRemoveResource(activeCategory, item.id);
                            }}
                            className="text-white/20 hover:text-red-400 p-1.5 rounded-full opacity-0 group-hover:opacity-100 transition-all"
                          >
                            <span className="material-symbols-outlined text-[16px]">
                              delete
                            </span>
                          </button>
                        </div>
                      </div>
                      <p className="text-[11px] text-gray-500 mt-1 line-clamp-2">
                        {item.desc}
                      </p>
                    </>
                  )}
                  {onAddTo && (
                    <div className="mt-3 flex justify-end gap-1.5">
                      {item.category === "rules" ||
                      activeCategory === "rules" ? (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (onAddPolicy) onAddPolicy(item);
                            else onAddTo(item, "included");
                          }}
                          className="px-2.5 py-1 rounded-lg bg-accent/20 hover:bg-accent hover:text-black text-[11px] font-bold text-accent transition-all flex items-center gap-1 cursor-pointer"
                        >
                          <span className="material-symbols-outlined text-[14px]">
                            add
                          </span>
                          Add Policy
                        </button>
                      ) : (
                        (["included", "addon"] as const).map((zone) => (
                          <button
                            key={zone}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              onAddTo(item, zone);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-accent hover:text-black text-[11px] font-bold text-white/80 transition-all flex items-center gap-1 cursor-pointer"
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              add
                            </span>
                            {zone === "included" ? "Included" : "Add-on"}
                          </button>
                        ))
                      )}
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}

          {catalogItems && catalogItems.length > 0 && (
            <div className="pt-1">
              {filteredResources.length > 0 && (
                <div className="flex items-center gap-2 mb-3">
                  <div className="flex-1 h-px bg-white/5" />
                  <span className="text-[9px] uppercase tracking-[0.2em] text-white/20 font-bold shrink-0">
                    Suggestions
                  </span>
                  <div className="flex-1 h-px bg-white/5" />
                </div>
              )}
              {filteredResources.length === 0 && (
                <p className="text-[10px] text-white/20 uppercase tracking-wider font-bold mb-3">
                  Suggestions
                </p>
              )}
              <div className="space-y-1.5">
                {catalogItems.map((name) => (
                  <button
                    key={name}
                    onClick={() => onAddCatalogItem?.(name)}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl bg-white/3 hover:bg-white/7 border border-white/5 hover:border-accent/20 text-left transition-all group"
                  >
                    <span className="text-xs text-white/50 group-hover:text-white transition-colors truncate">
                      {name}
                    </span>
                    <span className="material-symbols-outlined text-[15px] text-white/20 group-hover:text-accent transition-colors shrink-0 ml-2">
                      add
                    </span>
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      </aside>
    </>
  );
}
