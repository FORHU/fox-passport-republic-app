"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { useVenueBuilderStore } from "@/features/venue/store/useVenueBuilderStore";
import { toast } from "sonner";
import {
  RESOURCE_CATEGORIES,
  ResourceItem,
} from "@/features/venue/data/venueBuilderData";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import {
  createVenue,
  fetchVenueCatalog,
  updateVenue,
} from "@/features/venue/api/venues";
import { LONG_DESCRIPTION_MAX, firstLimitError } from "@/shared/lib/limits";
import { todayStr } from "@/features/venue/helpers/calendar";

type VenueCatalog = { tech: string[]; amenities: string[]; staff: string[] };
const CATALOG_TABS = new Set(["tech", "amenities", "staff"]);

// Assumed share of bookings that purchase at least one add-on — add-ons are
// optional upsells, not part of the base rental, so their projected revenue
// is discounted relative to the (already-occupancy-weighted) base rate.
const ADDON_ATTACH_RATE = 0.2;

// Validates and resolves selected type against allowed VenueCategory enums (api#439)
function resolveVenueCategory(venueType: string) {
  const mapped = venueType.toLowerCase().replace(/\s+/g, "_");
  const valid = [
    "indoor",
    "outdoor",
    "mix",
    "hotel",
    "beach_resort",
    "garden",
    "other",
  ];
  return valid.includes(mapped) ? mapped : undefined;
}

// The closed days chosen while creating the venue, sent as `blockedDates`
// (mobile#506), minus days already past. Always sent, even empty: a later
// save only ever updates this builder's own draft, which nobody can book, so
// the list here is the whole truth and opening every day must clear them.
function blockedDatesFor(closedDays: string[]): string[] {
  const today = todayStr();
  return closedDays.filter((d) => d >= today);
}

export function useVenueBuilder() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const store = useVenueBuilderStore();
  const { uploadFile } = useFileUpload();
  const savedDraftId = useRef<string | null>(null);

  const [catalog, setCatalog] = useState<VenueCatalog | null>(null);

  useEffect(() => {
    fetchVenueCatalog()
      .then(setCatalog)
      .catch(() => {});
  }, []);

  // Catalog suggestions for the active tab, excluding already-added names
  const catalogItems = useMemo(() => {
    if (!catalog || !CATALOG_TABS.has(store.activeCategory)) return [];
    const key = store.activeCategory as keyof VenueCatalog;
    const existing = new Set(
      (store.resources[store.activeCategory] || []).map((r) =>
        r.name.toLowerCase(),
      ),
    );
    const all = catalog[key] || [];
    const visible = store.searchQuery
      ? all.filter((n) =>
          n.toLowerCase().includes(store.searchQuery.toLowerCase()),
        )
      : all;
    return visible.filter((n) => !existing.has(n.toLowerCase()));
  }, [catalog, store.activeCategory, store.resources, store.searchQuery]);

  const handleAddCatalogItem = useCallback(
    (name: string) => {
      const catDef = RESOURCE_CATEGORIES.find(
        (c) => c.id === store.activeCategory,
      );
      const newResource: ResourceItem = {
        id: `catalog-${store.activeCategory}-${Date.now()}`,
        name,
        value: 0,
        icon: catDef?.icon || "star",
        desc: "",
        category: store.activeCategory,
      };
      store.addCustomResource(store.activeCategory, newResource);
    },
    [store],
  );

  // Get filtered resources based on active category and search
  const filteredResources = useMemo(() => {
    const resources = store.resources[store.activeCategory] || [];
    if (!store.searchQuery) return resources;
    return resources.filter((r) =>
      r.name.toLowerCase().includes(store.searchQuery.toLowerCase()),
    );
  }, [store.resources, store.activeCategory, store.searchQuery]);

  // Calculate revenue. Standard Features (`includedItems`) are part of the
  // base rental — their listed values are informational only and don't add
  // to the projection, since guests already pay for them via the nightly
  // rate. Only Monetized Add-ons (`addonItems`) contribute extra revenue,
  // and only at the assumed ADDON_ATTACH_RATE share of bookings.
  const revenue = useMemo(() => {
    const monthlyBase = store.baseRate * 30 * (store.occupancyRate / 100);
    const monthlyAddons =
      store.addonItems.reduce((acc, item) => acc + item.value, 0) *
      30 *
      (store.occupancyRate / 100) *
      ADDON_ATTACH_RATE;
    return { monthlyBase, monthlyAddons, total: monthlyBase + monthlyAddons };
  }, [store.baseRate, store.occupancyRate, store.addonItems]);

  // Get current category label
  const currentCategoryLabel = useMemo(() => {
    return (
      RESOURCE_CATEGORIES.find((c) => c.id === store.activeCategory)?.label ||
      ""
    );
  }, [store.activeCategory]);

  // Drag handlers
  const handleDragStart = useCallback(
    (e: React.DragEvent, item: ResourceItem) => {
      store.setDraggedItem(item);
      e.dataTransfer.effectAllowed = "copy";
    },
    [store],
  );

  const handleDragOver = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      store.setIsDragOver(true);
    },
    [store],
  );

  const handleDragLeave = useCallback(() => {
    store.setIsDragOver(false);
  }, [store]);

  const handleDrop = useCallback(
    (e: React.DragEvent, zone: "included" | "addon") => {
      e.preventDefault();
      store.setIsDragOver(false);
      if (store.draggedItem) {
        if (zone === "included") {
          store.addIncludedItem(store.draggedItem);
        } else {
          store.addAddonItem(store.draggedItem);
        }
      }
      store.setDraggedItem(null);
    },
    [store],
  );

  // Tap-to-add, for touch screens where drag and drop does not fire.
  const addResourceTo = useCallback(
    (item: ResourceItem, zone: "included" | "addon") => {
      if (zone === "included") store.addIncludedItem(item);
      else store.addAddonItem(item);
      toast.success(
        `${item.name} added ${zone === "included" ? "as included" : "as an add-on"}`,
      );
    },
    [store],
  );

  // Custom item handlers
  const handleAddCustomItem = useCallback(() => {
    if (!store.newItem.name) return;
    const newResource: ResourceItem = {
      id: `custom-${Date.now()}`,
      name: store.newItem.name,
      value: Number(store.newItem.value) || 0,
      icon:
        RESOURCE_CATEGORIES.find((c) => c.id === store.activeCategory)?.icon ||
        "star",
      desc: store.newItem.desc || "Custom item added by host.",
      category: store.activeCategory,
    };
    store.addCustomResource(store.activeCategory, newResource);
    store.setNewItem({ name: "", value: "", desc: "" });
    store.setShowCustomForm(false);
  }, [store]);

  // Gallery handlers
  const addImageToGallery = useCallback(
    (files: File[]) => {
      files.forEach((file) => {
        const url = URL.createObjectURL(file);
        store.addGalleryItem({
          id: Math.random().toString(36).substr(2, 9),
          url,
          caption: file.name,
          file,
        });
      });
    },
    [store],
  );

  const removeImageFromGallery = useCallback(
    (id: string) => {
      store.removeGalleryItem(id);
    },
    [store],
  );

  // Navigation handlers
  const handleBack = useCallback(() => {
    router.push("/creator-dashboard");
  }, [router]);

  const handleSaveDraft = useCallback(async () => {
    if (!store.venueName) {
      toast.error("Please enter a venue name before saving");
      return;
    }
    const draftLimitMsg = firstLimitError({
      name: store.venueName,
      description: store.description,
      descriptionMax: LONG_DESCRIPTION_MAX,
      quantity: store.capacity,
    });
    if (draftLimitMsg) {
      toast.error(draftLimitMsg);
      return;
    }

    store.setIsSubmitting(true);
    try {
      const allItems = [...store.includedItems, ...store.addonItems];
      const payload = {
        name: store.venueName,
        description: store.description || undefined,
        category: resolveVenueCategory(store.venueType),
        capacity: parseInt(store.capacity) || undefined,
        address: store.location || undefined,
        city: store.city || undefined,
        state: store.state || undefined,
        district: store.district || undefined,
        country: store.country || undefined,
        boundary: store.boundary ?? undefined,
        coverageArea: store.coverageArea ?? undefined,
        price: store.baseRate || undefined,
        extraGuestRate: store.extraGuestRate || undefined,
        spaceType: allItems
          .filter((i) => i.category === "spaces")
          .map((i) => i.name),
        amenities: allItems
          .filter((i) => i.category === "amenities")
          .map((i) => i.name),
        techAv: allItems
          .filter((i) => i.category === "tech")
          .map((i) => i.name),
        staffing: allItems
          .filter((i) => i.category === "staff")
          .map((i) => i.name),
        policies: store.policyItems.map((i) => i.name),
        operatingHours: {
          studioResources: {
            includedItems: store.includedItems,
            addonItems: store.addonItems,
          },
        },
        cancellationPolicyId: store.cancellationPolicyId || undefined,
        cancellationType: store.cancellationType || undefined,
        flexibleRefundPercent: store.flexibleRefundPercent,
        flexibleRefundHours: store.flexibleRefundHours,
        blockedDates: blockedDatesFor(store.closedDays),
        status: "draft",
      };

      if (savedDraftId.current) {
        await updateVenue(savedDraftId.current, payload);
      } else {
        const result = await createVenue(payload);
        const newId = (result as any)?.data?.id ?? (result as any)?.id;
        if (newId) savedDraftId.current = String(newId);
      }
      toast.success("Draft saved");
    } catch (error: any) {
      const msg = error?.response?.data?.message || "Failed to save draft";
      toast.error(msg);
    } finally {
      store.setIsSubmitting(false);
    }
  }, [store]);

  const handlePublish = useCallback(async () => {
    const missing: string[] = [];
    if (!store.venueName) missing.push("Venue Name");
    if (!store.venueType) missing.push("Category");
    if (!store.description) missing.push("Description");
    if (!store.location) missing.push("Address");
    if (!store.city) missing.push("City");
    if (!store.country) missing.push("Country");
    if (/^philippines$/i.test(store.country.trim())) {
      if (!store.state) missing.push("Province");
      if (!store.district) missing.push("Barangay");
    }

    if (missing.length > 0) {
      toast.error(`Please fill in: ${missing.join(", ")}`);
      return;
    }

    const limitMsg = firstLimitError({
      name: store.venueName,
      description: store.description,
      descriptionMax: LONG_DESCRIPTION_MAX,
      quantity: store.capacity,
    });
    if (limitMsg) {
      toast.error(limitMsg);
      return;
    }

    const capacityNum = parseInt(store.capacity);
    if (isNaN(capacityNum) || capacityNum < 1) {
      toast.error("Capacity must be at least 1");
      return;
    }

    store.setIsSubmitting(true);
    try {
      const allItems = [...store.includedItems, ...store.addonItems];
      const galleryFiles = store.gallery
        .map((item) => item.file)
        .filter((file) => file !== undefined) as File[];

      if (galleryFiles.length === 0) {
        toast.error("At least one image is required for your venue.");
        return;
      }

      const imgIds: string[] = [];
      for (const file of galleryFiles) {
        const uploadResult = await uploadFile(file);
        if (uploadResult && uploadResult.fileId) {
          imgIds.push(uploadResult.fileId);
        } else {
          throw new Error("One or more images failed to upload.");
        }
      }

      const payload = {
        name: store.venueName,
        description: store.description,
        category: resolveVenueCategory(store.venueType),
        capacity: parseInt(store.capacity) || 1,
        address: store.location,
        city: store.city,
        state: store.state || undefined,
        district: store.district || undefined,
        country: store.country,
        boundary: store.boundary ?? undefined,
        coverageArea: store.coverageArea ?? undefined,
        price: store.baseRate,
        extraGuestRate: store.extraGuestRate || undefined,
        spaceType: allItems
          .filter((i) => i.category === "spaces")
          .map((i) => i.name),
        amenities: allItems
          .filter((i) => i.category === "amenities")
          .map((i) => i.name),
        techAv: allItems
          .filter((i) => i.category === "tech")
          .map((i) => i.name),
        staffing: allItems
          .filter((i) => i.category === "staff")
          .map((i) => i.name),
        policies: store.policyItems.map((i) => i.name),
        operatingHours: {
          studioResources: {
            includedItems: store.includedItems,
            addonItems: store.addonItems,
          },
        },
        cancellationPolicyId: store.cancellationPolicyId || undefined,
        cancellationType: store.cancellationType || undefined,
        flexibleRefundPercent: store.flexibleRefundPercent,
        flexibleRefundHours: store.flexibleRefundHours,
        blockedDates: blockedDatesFor(store.closedDays),
        imgIds,
        status: "pending",
      };

      let createdVenue: any;
      if (savedDraftId.current) {
        createdVenue = await updateVenue(savedDraftId.current, payload);
      } else {
        createdVenue = await createVenue(payload);
      }

      if (createdVenue && createdVenue.id) {
        toast.success("Venue submitted for review!");

        // Invalidate queries to ensure real-time update
        queryClient.invalidateQueries({ queryKey: ["host-data", "venues"] });
        queryClient.invalidateQueries({ queryKey: ["admin-data", "venues"] });

        setTimeout(() => {
          router.push("/creator-dashboard");
          store.reset();
        }, 1500);
      }
    } catch (error: any) {
      console.error(
        "Publishing error:",
        error.response?.data || error.message || error,
      );
      toast.error(
        error.response?.data?.message ||
          error.message ||
          "Failed to publish venue",
      );
    } finally {
      store.setIsSubmitting(false);
    }
  }, [store, router, uploadFile]);

  return {
    // State
    ...store,
    filteredResources,
    catalogItems,
    revenue,
    currentCategoryLabel,

    // Handlers
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    addResourceTo,
    handleAddCustomItem,
    handleAddCatalogItem,
    handleRemoveCustomResource: store.removeCustomResource,
    addImageToGallery,
    removeImageFromGallery,
    handleBack,
    handleSaveDraft,
    handlePublish,
  };
}
