import { create } from "zustand";
import {
  ResourceItem,
  GalleryItem,
  INITIAL_RESOURCES,
} from "@/features/venue/data/venueBuilderData";
import type { CoverageArea } from "@/features/venue/types/venue";

interface VenueBuilderState {
  // Resources
  resources: Record<string, ResourceItem[]>;

  // Venue Details
  venueName: string;
  description: string;
  venueType: string;
  /** Free-text type when `venueType` is "Other" — sent as the actual category. */
  venueTypeOther: string;
  capacity: string;
  location: string;
  country: string;
  city: string;
  state: string;
  district: string;
  gallery: GalleryItem[];

  // Cancellation Policy
  cancellationPolicyId: string | null;
  cancellationType: "Flexible" | "Non-Refundable" | "";
  flexibleRefundPercent: number;
  flexibleRefundHours: number;

  // Package Items
  includedItems: ResourceItem[];
  addonItems: ResourceItem[];
  policyItems: ResourceItem[];
  baseRate: number;
  occupancyRate: number;
  /** Rate per guest beyond `capacity`, per billing unit — same shape as
   *  `baseRate`. 0 (falsy) means "not offering over-capacity requests":
   *  the booking screen hard-caps guest count at `capacity` instead. */
  extraGuestRate: number;

  // UI State
  activeCategory: string;
  searchQuery: string;
  showGuide: boolean;
  showCustomForm: boolean;
  isSubmitting: boolean;
  isDragOver: boolean;
  draggedItem: ResourceItem | null;
  newItem: { name: string; value: string; desc: string };

  // `lat`/`lng` are only a "recenter the map here" hint (e.g. from picking a
  // city in the address autocomplete); the actual service area is `boundary`.
  lat: number | null;
  lng: number | null;
  boundary: [number, number][] | null;
  /** How far the venue serves; optional, `null` when not picked. */
  coverageArea: CoverageArea | null;

  /** Days a new venue is closed (`YYYY-MM-DD`, sorted), chosen while creating
   *  it and sent once as `blockedDates`, as on mobile (mobile#506). A saved
   *  venue's days are changed one by one on its edit page instead. */
  closedDays: string[];

  // Actions - Venue Details
  setVenueName: (name: string) => void;
  setDescription: (desc: string) => void;
  setVenueType: (type: string) => void;
  setVenueTypeOther: (type: string) => void;
  setCapacity: (cap: string) => void;
  setLocation: (loc: string) => void;
  setCountry: (c: string) => void;
  setCity: (c: string) => void;
  setState: (s: string) => void;
  setDistrict: (d: string) => void;
  setLat: (lat: number | null) => void;
  setLng: (lng: number | null) => void;
  setBoundary: (boundary: [number, number][] | null) => void;
  setCoverageArea: (coverageArea: CoverageArea | null) => void;
  /** Closes an open day, or opens a closed one. */
  toggleClosedDay: (day: string) => void;

  // Actions - Gallery
  addGalleryItem: (item: GalleryItem) => void;
  removeGalleryItem: (id: string) => void;

  // Actions - Resources
  addCustomResource: (category: string, item: ResourceItem) => void;
  updateCustomResource: (
    category: string,
    id: string,
    updates: Partial<ResourceItem>,
  ) => void;
  removeCustomResource: (category: string, id: string) => void;

  // Actions - Cancellation Policy
  setCancellationPolicyId: (id: string | null) => void;
  setCancellationType: (type: "Flexible" | "Non-Refundable" | "") => void;
  setFlexibleRefundPercent: (rate: number) => void;
  setFlexibleRefundHours: (hours: number) => void;

  // Actions - Package Items
  addIncludedItem: (item: ResourceItem) => void;
  updateIncludedItem: (id: string, updates: Partial<ResourceItem>) => void;
  removeIncludedItem: (id: string) => void;
  addAddonItem: (item: ResourceItem) => void;
  updateAddonItem: (id: string, updates: Partial<ResourceItem>) => void;
  removeAddonItem: (id: string) => void;

  // Actions - Policy Items
  addPolicyItem: (item: ResourceItem) => void;
  updatePolicyItem: (id: string, updates: Partial<ResourceItem>) => void;
  removePolicyItem: (id: string) => void;
  setBaseRate: (rate: number) => void;
  setOccupancyRate: (rate: number) => void;
  setExtraGuestRate: (rate: number) => void;

  // Actions - UI State
  setActiveCategory: (cat: string) => void;
  setSearchQuery: (query: string) => void;
  setShowGuide: (show: boolean) => void;
  setShowCustomForm: (show: boolean) => void;
  setIsSubmitting: (submitting: boolean) => void;
  setIsDragOver: (over: boolean) => void;
  setDraggedItem: (item: ResourceItem | null) => void;
  setNewItem: (item: { name: string; value: string; desc: string }) => void;

  // Reset
  reset: () => void;
}

// Data-only fields used for reset. Never include action functions here —
// spreading them into set() would overwrite Zustand's real implementations with no-ops.
const initialData = {
  resources: INITIAL_RESOURCES,
  venueName: "",
  description: "",
  venueType: "",
  venueTypeOther: "",
  capacity: "",
  location: "",
  country: "",
  city: "",
  state: "",
  district: "",
  lat: null as number | null,
  lng: null as number | null,
  boundary: null as [number, number][] | null,
  coverageArea: null as CoverageArea | null,
  closedDays: [] as string[],
  gallery: [] as GalleryItem[],
  cancellationPolicyId: null as string | null,
  cancellationType: "" as "Flexible" | "Non-Refundable" | "",
  flexibleRefundPercent: 100,
  flexibleRefundHours: 24,
  includedItems: [] as ResourceItem[],
  addonItems: [] as ResourceItem[],
  policyItems: [] as ResourceItem[],
  baseRate: 0,
  occupancyRate: 60,
  extraGuestRate: 0,
  activeCategory: "spaces",
  searchQuery: "",
  showGuide: true,
  showCustomForm: false,
  isSubmitting: false,
  isDragOver: false,
  draggedItem: null as ResourceItem | null,
  newItem: { name: "", value: "", desc: "" },
};

/** Same item: same id, or the same name (case and spaces ignored). Items
 *  restored from a saved venue may lack a name, so it is read defensively. */
const itemKey = (item: ResourceItem) =>
  (typeof item.name === "string" ? item.name : "").trim().toLowerCase();
function isSameItem(a: ResourceItem, b: ResourceItem): boolean {
  return a.id === b.id || (itemKey(a) !== "" && itemKey(a) === itemKey(b));
}

export const useVenueBuilderStore = create<VenueBuilderState>((set) => ({
  ...initialData,

  // Venue Details Actions
  setVenueName: (name) => set({ venueName: name }),
  setDescription: (desc) => set({ description: desc }),
  setVenueType: (type) => set({ venueType: type }),
  setVenueTypeOther: (type) => set({ venueTypeOther: type }),
  setCapacity: (cap) => set({ capacity: cap }),
  setLocation: (loc) => set({ location: loc }),
  setCountry: (c) => set({ country: c }),
  setCity: (c) => set({ city: c }),
  setState: (s) => set({ state: s }),
  setDistrict: (d) => set({ district: d }),
  setLat: (lat) => set({ lat }),
  setLng: (lng) => set({ lng }),
  setBoundary: (boundary) => set({ boundary }),
  setCoverageArea: (coverageArea) => set({ coverageArea }),
  toggleClosedDay: (day) =>
    set((state) => ({
      closedDays: state.closedDays.includes(day)
        ? state.closedDays.filter((d) => d !== day)
        : [...state.closedDays, day].sort(),
    })),

  // Gallery Actions
  addGalleryItem: (item) =>
    set((state) => ({ gallery: [...state.gallery, item] })),
  removeGalleryItem: (id) =>
    set((state) => ({ gallery: state.gallery.filter((g) => g.id !== id) })),

  // Resources Actions
  addCustomResource: (category, item) =>
    set((state) => ({
      resources: {
        ...state.resources,
        [category]: [item, ...(state.resources[category] || [])],
      },
    })),
  updateCustomResource: (category, id, updates) =>
    set((state) => ({
      resources: {
        ...state.resources,
        [category]: (state.resources[category] || []).map((r) =>
          r.id === id ? { ...r, ...updates } : r,
        ),
      },
    })),
  removeCustomResource: (category, id) =>
    set((state) => ({
      resources: {
        ...state.resources,
        [category]: (state.resources[category] || []).filter(
          (r) => r.id !== id,
        ),
      },
    })),

  // Cancellation Policy Actions
  setCancellationPolicyId: (id) => set({ cancellationPolicyId: id }),
  setCancellationType: (type) => set({ cancellationType: type }),
  setFlexibleRefundPercent: (pct) => set({ flexibleRefundPercent: pct }),
  setFlexibleRefundHours: (hours) => set({ flexibleRefundHours: hours }),

  // Package Items Actions
  addIncludedItem: (item) =>
    set((state) => {
      if (item.category === "rules") {
        if (
          state.policyItems.find(
            (p) => p.name.toLowerCase() === item.name.toLowerCase(),
          )
        )
          return state;
        return { policyItems: [...state.policyItems, item] };
      }
      if (state.includedItems.find((i) => isSameItem(i, item))) return state;
      // An item lives in one zone (api#495): marking it Included moves it out
      // of the add-ons and clears its price.
      return {
        includedItems: [...state.includedItems, { ...item, value: 0 }],
        addonItems: state.addonItems.filter((i) => !isSameItem(i, item)),
      };
    }),
  updateIncludedItem: (id, updates) =>
    set((state) => ({
      includedItems: state.includedItems.map((i) =>
        i.id === id ? { ...i, ...updates, value: 0 } : i,
      ),
    })),
  removeIncludedItem: (id) =>
    set((state) => ({
      includedItems: state.includedItems.filter((i) => i.id !== id),
    })),
  addAddonItem: (item) =>
    set((state) => {
      if (item.category === "rules") {
        if (
          state.policyItems.find(
            (p) => p.name.toLowerCase() === item.name.toLowerCase(),
          )
        )
          return state;
        return { policyItems: [...state.policyItems, item] };
      }
      if (state.addonItems.find((i) => isSameItem(i, item))) return state;
      // Moving an Included item to the add-ons makes it Not Included again;
      // the host can then set its price (api#495).
      return {
        addonItems: [...state.addonItems, item],
        includedItems: state.includedItems.filter((i) => !isSameItem(i, item)),
      };
    }),
  updateAddonItem: (id, updates) =>
    set((state) => ({
      addonItems: state.addonItems.map((i) =>
        i.id === id ? { ...i, ...updates } : i,
      ),
    })),
  removeAddonItem: (id) =>
    set((state) => ({
      addonItems: state.addonItems.filter((i) => i.id !== id),
    })),

  // Policy Items Actions
  addPolicyItem: (item) =>
    set((state) => {
      if (
        state.policyItems.find(
          (p) => p.name.toLowerCase() === item.name.toLowerCase(),
        )
      )
        return state;
      return { policyItems: [...state.policyItems, item] };
    }),
  updatePolicyItem: (id, updates) =>
    set((state) => ({
      policyItems: state.policyItems.map((p) =>
        p.id === id ? { ...p, ...updates } : p,
      ),
    })),
  removePolicyItem: (id) =>
    set((state) => ({
      policyItems: state.policyItems.filter((p) => p.id !== id),
    })),
  setBaseRate: (rate) => set({ baseRate: rate }),
  setOccupancyRate: (rate) => set({ occupancyRate: rate }),
  setExtraGuestRate: (rate) => set({ extraGuestRate: rate }),

  // UI State Actions
  setActiveCategory: (cat) =>
    set({ activeCategory: cat, searchQuery: "", showCustomForm: false }),
  setSearchQuery: (query) => set({ searchQuery: query }),
  setShowGuide: (show) => set({ showGuide: show }),
  setShowCustomForm: (show) => set({ showCustomForm: show }),
  setIsSubmitting: (submitting) => set({ isSubmitting: submitting }),
  setIsDragOver: (over) => set({ isDragOver: over }),
  setDraggedItem: (item) => set({ draggedItem: item }),
  setNewItem: (item) => set({ newItem: item }),

  // Reset — only resets data fields, never action functions
  reset: () =>
    set((state) => {
      state.gallery.forEach((item) => {
        if (item.url?.startsWith("blob:")) URL.revokeObjectURL(item.url);
      });
      return { ...initialData };
    }),
}));
