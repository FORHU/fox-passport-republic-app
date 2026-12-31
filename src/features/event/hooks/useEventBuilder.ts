"use client";

import {
  needsPin,
  saveChosenPin,
  venueSpot,
} from "@/features/event/lib/newPin";
import {
  eventPriceError,
  packagePricingPayload,
} from "@/features/event/lib/packagePricing";
import { useCallback, useMemo, useRef } from "react";
import { useRouter } from "next/navigation";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import api from "@/shared/lib/axios";
import { toast } from "sonner";
import { useEffect, useState } from "react";
import {
  VENUE_ICONS,
  TALENT_ICONS,
  ResourceItem,
} from "@/features/event/data/eventBuilderData";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { countWords } from "@/features/event/utils/textStats";
import { fetchMyAffiliations } from "@/shared/api/venue-affiliations";
import { EVENT_DESCRIPTION_MAX, firstLimitError } from "@/shared/lib/limits";

/** Venues load a page at a time, up to 1,000. */
const VENUE_PAGE_SIZE = 100;
const VENUE_PAGE_CAP = 10;

/**
 * A venue that isn't the host's own or a partner's: saving the package sends
 * its Mayor a request rather than adding it at once (api#459).
 */
export function isRequestVenue(item: ResourceItem): boolean {
  return (
    item.resourceType === "venue" &&
    Boolean(item.affiliationStatus) &&
    item.affiliationStatus !== "approved"
  );
}

// `category` on the backend is a fixed enum (corporate/birthday/wedding/
// social/other) — unlike a venue's free-text category, there's no field to
// send a custom "Other" label to. It's folded into the description instead,
// with a stable prefix so an edit reload can parse it back out.
const CATEGORY_OTHER_PREFIX_RE = /^Event type: (.+?)\n\n/;

export function withCategoryOtherNote(
  description: string,
  category: string,
  categoryOther: string,
): string {
  if (category !== "Other" || !categoryOther.trim()) return description;
  return `Event type: ${categoryOther.trim()}\n\n${description}`;
}

export function splitCategoryOtherNote(description: string): {
  categoryOther: string;
  description: string;
} {
  const match = description.match(CATEGORY_OTHER_PREFIX_RE);
  if (!match) return { categoryOther: "", description };
  return {
    categoryOther: match[1],
    description: description.slice(match[0].length),
  };
}

/**
 * A gear or service listing's category and who supplies it, as `/asset` and
 * `/service` return them (app#469). Missing fields are left out.
 */
export function listingDetails(raw: {
  category?: unknown;
  owner?: { id?: unknown; name?: unknown } | null;
}): Pick<ResourceItem, "category" | "providerId" | "providerName"> {
  const cat = raw.category as string | { slug?: string } | null | undefined;
  const category = typeof cat === "string" ? cat : cat?.slug;
  const providerId =
    typeof raw.owner?.id === "string" ? raw.owner.id : undefined;
  const providerName =
    typeof raw.owner?.name === "string" && raw.owner.name.trim()
      ? raw.owner.name.trim()
      : undefined;
  return {
    ...(category ? { category } : {}),
    ...(providerId ? { providerId } : {}),
    ...(providerName ? { providerName } : {}),
  };
}

export interface BlueprintHealthItem {
  id: "title" | "category" | "venue" | "price" | "gallery" | "description";
  label: string;
  met: boolean;
  required: boolean;
}

/** The fields that make the builder save by itself once they change. */
const AUTO_SAVED = [
  "eventTitle",
  "description",
  "category",
  "date",
  "location",
  "maxAttendees",
  "billing",
  "eventPrice",
  "cancellationPolicyId",
  "targetCity",
  "targetState",
  "targetCountry",
  "lat",
  "lng",
  "baseItems",
] as const;

/** What the builder holds now, to tell a change from filling in the form. */
export const builderSnapshot = () => {
  const state = useEventBuilderStore.getState();
  return JSON.stringify(AUTO_SAVED.map((field) => state[field]));
};

/**
 * `savedAs` is for editing a saved package: the snapshot of it as loaded, or
 * null while it loads. Nothing saves by itself until the form differs from it,
 * so opening a live package doesn't change it (app#610). Left out, every
 * change is saved, as when creating one.
 */
export function useEventBuilder({ savedAs }: { savedAs?: string | null } = {}) {
  const router = useRouter();
  const store = useEventBuilderStore();
  const { uploadFile } = useFileUpload();
  const currentUserId = useAuthStore((s) => s.user?.id);

  const [realResources, setRealResources] = useState<
    Record<string, ResourceItem[]>
  >({
    venue: [],
    talent: [],
    service: [],
    equipment: [],
  });

  // Fetch real data on mount
  useEffect(() => {
    const fetchData = async () => {
      try {
        // Fetch Venues: every page, since the palette searches what is
        // loaded and any live venue can be invited (api#459). The API
        // returns 50 by default and at most 100 a page.
        let venues: ResourceItem[] = [];
        const rawVenues: Record<string, unknown>[] = [];
        for (let page = 1; page <= VENUE_PAGE_CAP; page++) {
          const venueResp = await api.get("/venues", {
            params: { limit: VENUE_PAGE_SIZE, page },
          });
          const rows =
            venueResp.data.venues ||
            venueResp.data.data ||
            (Array.isArray(venueResp.data) ? venueResp.data : []);
          if (!Array.isArray(rows)) break;
          rawVenues.push(...rows);
          const total = Number(venueResp.data.total);
          if (
            rows.length < VENUE_PAGE_SIZE ||
            (Number.isFinite(total) && rawVenues.length >= total)
          )
            break;
        }

        if (rawVenues && Array.isArray(rawVenues)) {
          venues = rawVenues
            .filter(
              (v: Record<string, unknown>) =>
                (v.status as string)?.toLowerCase() === "available",
            )
            .map((v: Record<string, unknown>) => ({
              id: String(v.id),
              name: String(v.name ?? ""),
              cost: Number(
                (v.price as number) || (v.baseRate as number) || 10000,
              ),
              icon: "location_city",
              desc: String(v.description || "Real venue from your gallery."),
              imageUrl: (v.images as any[])?.[0]?.url ?? undefined,
              resourceType: "venue" as const,
              city: v.city as string | undefined,
              state: v.state as string | undefined,
              country: v.country as string | undefined,
              lat: v.lat as number | null | undefined,
              lng: v.lng as number | null | undefined,
              mayorId: v.mayorId as string | undefined,
            }));
        }

        // Any live venue can go in the Core Package (api#459). One the host
        // runs, or holds an approved affiliation with (a partner), joins at
        // once; any other sends its Mayor a request when the package is
        // saved. "approved" marks the first kind. Owned venues never need a
        // lookup.
        const affiliationByVenueId = new Map<string, "approved" | "pending">();
        try {
          const mine = await fetchMyAffiliations();
          for (const aff of mine.asEventFoxer) {
            if (aff.status === "approved") {
              affiliationByVenueId.set(aff.venueId, "approved");
            } else if (
              aff.status === "pending" &&
              !affiliationByVenueId.has(aff.venueId)
            ) {
              affiliationByVenueId.set(aff.venueId, "pending");
            }
          }
        } catch (error) {
          console.error("Error fetching venue affiliations:", error);
        }
        venues = venues.map((v) => ({
          ...v,
          affiliationStatus:
            v.mayorId && v.mayorId === currentUserId
              ? "approved"
              : (affiliationByVenueId.get(v.id) ?? "none"),
        }));

        // Fetch Assets/Services
        const [assetResp, serviceResp] = await Promise.all([
          api.get("/asset"),
          api.get("/service"),
        ]);

        const talent: ResourceItem[] = [];
        const service: ResourceItem[] = [];
        const equipment: ResourceItem[] = [];

        // Process Assets
        if (assetResp.data.assets) {
          assetResp.data.assets.forEach((a: any) => {
            const item: ResourceItem = {
              id: a.id,
              name: a.name,
              // `price` comes off the wire as a Prisma Decimal, which
              // serializes to a numeric *string* (e.g. "5000.00") — left
              // un-wrapped, financials' `reduce((a, i) => a + price(i), 0)`
              // silently switches to string concatenation the moment one
              // of these hits it, producing a corrupted total (e.g.
              // "05000" + "1600" instead of 6600). Number(...) here matches
              // how the venue mapping above already handles the same field.
              cost: Number(a.price) || 5000,
              icon: "inventory_2",
              desc: a.description || "Real asset from the database.",
              imageUrl: a.images?.[0]?.url ?? undefined,
              resourceType: "asset",
              ...listingDetails(a),
            };

            // category is returned as a plain enum string (e.g. "sound_system"), not an object
            const slug = (
              typeof a.category === "string"
                ? a.category
                : (a.category?.slug ?? "")
            ).toLowerCase();
            if (slug === "entertainment") {
              talent.push({ ...item, icon: "music_note" });
            } else if (["planning", "catering", "photography"].includes(slug)) {
              service.push({
                ...item,
                icon:
                  slug === "catering"
                    ? "restaurant"
                    : slug === "photography"
                      ? "camera_alt"
                      : "event_note",
              });
            } else if (slug === "equipment" || slug === "sound_system") {
              equipment.push({ ...item, icon: "speaker" });
            } else if (
              ["decorations", "decoration", "furnitures", "furniture"].includes(
                slug,
              )
            ) {
              service.push({ ...item, icon: "brush" });
            } else {
              service.push(item);
            }
          });
        }

        // Process Services
        const rawServices =
          serviceResp.data.services || serviceResp.data.data || [];
        if (Array.isArray(rawServices)) {
          rawServices.forEach((s: any) => {
            const item: ResourceItem = {
              id: s.id,
              name: s.name,
              // Same string-Decimal issue as the asset mapping above.
              cost: Number(s.price) || 7500,
              icon: "work_outline",
              desc: s.description || "Premium service for your event.",
              imageUrl: s.images?.[0]?.url ?? undefined,
              resourceType: "service",
              ...listingDetails(s),
            };

            // Services have category as a string
            const category =
              typeof s.category === "string"
                ? s.category.toLowerCase()
                : s.category?.slug?.toLowerCase();

            // Performer categories (see PERFORMER_SERVICE_CATEGORIES
            // in the api's src/types/permissions.ts) land in the talent bucket
            // regardless of icon — "entertainment" is the legacy/paused value,
            // the rest are the granular categories new listings use.
            if (
              [
                "entertainment",
                "photography",
                "videography",
                "dj",
                "live_band",
                "mc",
              ].includes(category)
            ) {
              const talentIconMap: Record<string, string> = {
                entertainment: "music_note",
                photography: "camera_alt",
                videography: "videocam",
                dj: "music_note",
                live_band: "music_note",
                mc: "mic",
              };
              talent.push({
                ...item,
                resourceType: "talent",
                icon: talentIconMap[category] || "music_note",
              });
            } else if (["planning", "catering"].includes(category)) {
              const iconMap: Record<string, string> = {
                catering: "restaurant",
                planning: "event_note",
              };
              service.push({
                ...item,
                icon: iconMap[category] || "work_outline",
              });
            } else {
              service.push(item);
            }
          });
        }

        setRealResources({
          venue: venues,
          talent,
          service,
          equipment,
        });
      } catch (error) {
        console.error("Error fetching event builder data:", error);
      }
    };
    fetchData();
  }, []);

  // Get filtered resources based on active category and search
  const filteredResources = useMemo(() => {
    const resources = realResources[store.activeCategory] || [];

    if (!store.searchQuery) return resources;
    const q = store.searchQuery.toLowerCase();
    // By name or by who supplies it (app#469).
    return resources.filter(
      (r) =>
        r.name.toLowerCase().includes(q) ||
        (r.providerName?.toLowerCase().includes(q) ?? false),
    );
  }, [store.activeCategory, store.searchQuery, realResources]);

  // Calculate financials. Uses each item's agreedPrice when the host has set
  // one (the same value that gets synced to the backend in handleSaveDraft /
  // handlePublish), falling back to the listing price otherwise — so the
  // numbers shown here never drift from what's actually being negotiated.
  const financials = useMemo(() => {
    // Coerced with Number(...) at the point of use, not just at fetch time
    // (see the Number(...) wrap added around a.price/s.price above) —
    // `baseItems` is persisted to localStorage (see the store's `persist`
    // middleware), so an item added before that fix stays in a citizen's
    // browser with a string `cost` indefinitely. Without this, `reduce`
    // silently degrades into string concatenation the moment one of these
    // hits it, producing a corrupted total no re-fetch can repair.
    const price = (item: ResourceItem) =>
      Number(item.agreedPrice ?? item.cost) || 0;

    const listingCost = store.baseItems.reduce(
      (a, i) => a + (Number(i.cost) || 0),
      0,
    );
    const baseCost = store.baseItems.reduce((a, i) => a + price(i), 0);
    const suggestedPrice = baseCost * (1 + store.targetMargin / 100);

    const venueCost = store.baseItems
      .filter((i) => i.resourceType === "venue" || VENUE_ICONS.includes(i.icon))
      .reduce((a, i) => a + price(i), 0);

    const talentCost = store.baseItems
      .filter(
        (i) => i.resourceType === "talent" || TALENT_ICONS.includes(i.icon),
      )
      .reduce((a, i) => a + price(i), 0);

    // Everything that isn't a venue or talent item — services, equipment,
    // decorations, etc. Filtered explicitly (rather than derived as
    // baseCost - venueCost - talentCost) so these three buckets are always
    // a true partition of baseCost and stay reconciled with the total shown
    // in the UI even if new resource categories are added later.
    const serviceCost = store.baseItems
      .filter(
        (i) =>
          i.resourceType !== "venue" &&
          !VENUE_ICONS.includes(i.icon) &&
          i.resourceType !== "talent" &&
          !TALENT_ICONS.includes(i.icon),
      )
      .reduce((a, i) => a + price(i), 0);

    return {
      baseCost,
      listingCost,
      suggestedPrice,
      venueCost,
      talentCost,
      serviceCost,
    };
  }, [store.baseItems, store.targetMargin]);

  // Blueprint health: a checklist mirroring what actually gates publishing
  // (Title, Category, and a venue — see handlePublish's own
  // validation) plus two recommended-but-not-required polish items (a
  // gallery of 5+ images and a 100+ word description, matching the
  // textarea's own word-count requirement). `readyToPublish` only depends
  // on the required rows, so it can never disagree with handlePublish.
  const blueprintHealth = useMemo(() => {
    // Any venue counts: one that isn't a partner's is asked when the
    // package is saved, and review waits for its answer (api#459).
    // Or one of the host's own Places instead (api#520).
    const hasVenue =
      !!store.placeId ||
      store.baseItems.some(
        (i) => i.resourceType === "venue" || VENUE_ICONS.includes(i.icon),
      );

    const items: BlueprintHealthItem[] = [
      {
        id: "title",
        label: "Event title",
        met: Boolean(store.eventTitle),
        required: true,
      },
      {
        id: "category",
        label: "Category selected",
        met: Boolean(store.category),
        required: true,
      },
      {
        id: "venue",
        label: "Venue or place chosen",
        met: hasVenue,
        required: true,
      },
      ...(store.billing === "per_event"
        ? [
            {
              id: "price" as const,
              label: "Price for the whole event",
              met:
                eventPriceError({
                  billing: store.billing,
                  eventPrice: store.eventPrice,
                }) === null,
              required: true,
            },
          ]
        : []),
      {
        id: "gallery",
        label: "5+ gallery images",
        met: store.gallery.length >= 5,
        required: false,
      },
      {
        id: "description",
        label: "100+ word description",
        met: countWords(store.description) >= 100,
        required: false,
      },
    ];

    const score = Math.round(
      (items.filter((i) => i.met).length / items.length) * 100,
    );
    const readyToPublish = items.filter((i) => i.required).every((i) => i.met);

    return { score, items, readyToPublish };
  }, [
    store.eventTitle,
    store.category,
    store.baseItems,
    store.placeId,
    store.billing,
    store.eventPrice,
    store.gallery.length,
    store.description,
  ]);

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

  const addResourceToCore = useCallback(
    (item: ResourceItem) => {
      // `store.addBaseItem` already no-ops on a duplicate id, but it did so
      // silently — this call site still fired the "Added to Core Package"
      // success toast regardless, telling the host something happened when
      // nothing did. Catch it here instead, before the venue-specific
      // checks below, so every resource type (talent, service, equipment)
      // gets an honest "already added" notice.
      const alreadyAdded = store.baseItems.some((i) => i.id === item.id);
      if (alreadyAdded) {
        toast.info(`${item.name} is already in your Core Package`);
        store.setDraggedItem(null);
        store.setIsDragOver(false);
        return false;
      }

      // Only one venue allowed in the Core Package
      if (item.resourceType === "venue") {
        const alreadyHasVenue = store.baseItems.some(
          (i) => i.resourceType === "venue" || VENUE_ICONS.includes(i.icon),
        );
        if (alreadyHasVenue) {
          toast.error(
            "Only one venue can be in the Core Package. Remove the existing venue first.",
          );
          store.setDraggedItem(null);
          store.setIsDragOver(false);
          return false;
        }
      }

      // A package is at a venue or a Place, never both (api#520).
      if (item.resourceType === "venue" && store.placeId) {
        store.setPlaceId(null);
        toast.info("Your place was removed: the event is now at this venue.");
      }

      store.addBaseItem(item);
      if (isRequestVenue(item)) {
        toast.success(`Added ${item.name} to Core Package`, {
          description:
            "Saving sends its Mayor a request. They have 3 days to accept.",
        });
      } else {
        toast.success(`Added ${item.name} to Core Package`);
      }

      // Auto-fill location fields when the first venue is added and location is empty
      if (item.resourceType === "venue" && !store.location) {
        const label = [item.city, item.state].filter(Boolean).join(", ");
        if (label) store.setLocation(label);
        if (item.city) store.setTargetCity(item.city);
        if (item.state) store.setTargetState(item.state);
        if (item.country) store.setTargetCountry(item.country);
        // After a private Place the host chooses the pin (`NewPinPrompt`).
        if (!store.pinCleared) {
          if (item.lat != null) store.setLat(item.lat);
          if (item.lng != null) store.setLng(item.lng);
        }
      }
      return true;
    },
    [store],
  );

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault();
      store.setIsDragOver(false);
      if (store.draggedItem) {
        addResourceToCore(store.draggedItem);
      }
      store.setDraggedItem(null);
    },
    [store, addResourceToCore],
  );

  // Gallery handlers
  const addImageToGallery = useCallback(
    (files: File[]) => {
      files.forEach((file) => {
        store.addGalleryItem({
          id: Math.random().toString(36).substring(2, 11),
          url: URL.createObjectURL(file),
          caption: file.name,
          file,
        });
      });
    },
    [store],
  );

  // Navigation handlers
  const handleBack = useCallback(() => {
    router.push("/creator-dashboard");
  }, [router]);

  const handleSaveDraft = useCallback(
    async (opts?: {
      silent?: boolean;
      syncInclusions?: boolean;
    }): Promise<boolean> => {
      // Read and claim the in-flight flag off live store state, not the render
      // snapshot: two calls in the same tick both see a stale `false` otherwise,
      // and the read-then-write inclusion sync below double-attaches resources.
      if (useEventBuilderStore.getState().isSubmitting) return false;
      useEventBuilderStore.getState().setIsSubmitting(true);
      if (!store.eventTitle) {
        useEventBuilderStore.getState().setIsSubmitting(false);
        if (!opts?.silent) toast.error("Add an event title before saving");
        return false;
      }
      const draftLimitMsg = firstLimitError({
        name: store.eventTitle,
        description: store.description,
        descriptionMax: EVENT_DESCRIPTION_MAX,
        quantity: store.maxAttendees > 0 ? store.maxAttendees : undefined,
      });
      if (draftLimitMsg) {
        useEventBuilderStore.getState().setIsSubmitting(false);
        if (!opts?.silent) toast.error(draftLimitMsg);
        return false;
      }

      // An auto-save leaves an unfinished price out; a save the host asked
      // for says what is missing.
      const pricingMsg = opts?.silent ? null : eventPriceError(store);
      if (pricingMsg) {
        useEventBuilderStore.getState().setIsSubmitting(false);
        toast.error(pricingMsg);
        return false;
      }

      const safeEventTypeMapping: Record<string, string> = {
        corporate: "corporate",
        birthday: "birthday",
        wedding: "wedding",
        social: "social",
        other: "other",
      };
      const rawCategory = store.category.toLowerCase().replace(/\s+/g, "_");
      const eventType = safeEventTypeMapping[rawCategory] || "other";

      store.setSaveStatus("saving");
      try {
        // Upload any gallery images that haven't been uploaded yet
        const uploadedIds: string[] = [];
        for (const item of store.gallery) {
          if (item.fileId) {
            uploadedIds.push(item.fileId);
          } else if (item.file) {
            const result = await uploadFile(item.file);
            if (result) {
              store.updateGalleryItemFileId(item.id, result.fileId);
              uploadedIds.push(result.fileId);
            }
          }
        }

        const description = withCategoryOtherNote(
          store.description,
          store.category,
          store.categoryOther,
        );
        const payload: Record<string, unknown> = {
          name: store.eventTitle,
          description: description || undefined,
          category: eventType,
          isPublic: false,
          maxAttendees: store.maxAttendees > 0 ? store.maxAttendees : undefined,
          // Per day or per event (api#858).
          ...packagePricingPayload(store),
          // Booking windows (api#675); null clears a date.
          priorityOpenAt: store.priorityOpenAt,
          publicOpenAt: store.publicOpenAt,
          targetCity: store.targetCity || undefined,
          targetState: store.targetState || undefined,
          targetCountry: store.targetCountry || undefined,
          lat: store.lat ?? undefined,
          lng: store.lng ?? undefined,
          cancellationPolicyId: store.cancellationPolicyId || undefined,
          ...(uploadedIds.length > 0 ? { imgIds: uploadedIds } : {}),
        };

        // Capture template ID before/after create so we can use it for inclusions sync
        let templateId = store.draftId;

        if (store.draftId) {
          try {
            await api.put(`/event-templates/${store.draftId}`, payload);
          } catch (putErr: any) {
            // Stale draftId (template was deleted or user lost ownership) — create fresh
            if (
              putErr?.response?.status === 404 ||
              putErr?.response?.status === 403
            ) {
              store.setDraftId(null);
              templateId = null;
            } else {
              throw putErr;
            }
          }
        }

        if (!templateId) {
          const resp = await api.post("/event-templates", payload);
          const created = resp.data?.template ?? resp.data?.data ?? resp.data;
          if (created?.id) {
            store.setDraftId(created.id);
            templateId = created.id;
          }
        }

        // Sync Core Package inclusions (venue / assets / services) when explicitly requested.
        // Only called before preview — NOT during auto-save to avoid excessive API calls.
        if (opts?.syncInclusions && templateId) {
          try {
            const currentResp = await api.get(`/event-templates/${templateId}`);
            const current = currentResp.data?.template ?? currentResp.data;
            const currentPlaceId: string | null =
              current?.placeId ?? current?.place?.id ?? null;

            // ── Place (api#520) ─────────────────────────────────────────────────
            // Off its Place first, or the API refuses the venue below.
            if (!store.placeId && currentPlaceId) {
              try {
                await api.delete(`/event-templates/${templateId}/place`);
              } catch (e) {
                console.error("[syncInclusions] clear place failed", e);
              }
            }

            // ── Venue ────────────────────────────────────────────────────────────
            const existingVenueIds: string[] = (current?.templateVenues ?? [])
              .map((tv: any) => tv.venueId)
              .filter(Boolean);
            const desiredVenue = store.baseItems.find(
              (i) => i.resourceType === "venue" || VENUE_ICONS.includes(i.icon),
            );
            for (const vId of existingVenueIds) {
              if (vId !== desiredVenue?.id) {
                try {
                  await api.delete(
                    `/event-templates/${templateId}/venues/${vId}`,
                  );
                } catch (e) {
                  console.error("[syncInclusions] remove venue failed", e);
                }
              }
            }
            if (desiredVenue && !existingVenueIds.includes(desiredVenue.id)) {
              try {
                await api.post(`/event-templates/${templateId}/venues`, {
                  venueId: desiredVenue.id,
                  agreedPrice: desiredVenue.agreedPrice ?? desiredVenue.cost,
                  // A venue is never optional (api#477).
                  isOptional: false,
                });
              } catch (e: any) {
                console.error(
                  "[syncInclusions] attach venue failed",
                  e?.response?.data ?? e,
                );
              }
            }

            // On its Place once no venue is left (the loop above removed it).
            if (store.placeId && store.placeId !== currentPlaceId) {
              try {
                await api.put(`/event-templates/${templateId}/place`, {
                  placeId: store.placeId,
                });
              } catch (e: any) {
                console.error(
                  "[syncInclusions] set place failed",
                  e?.response?.data ?? e,
                );
              }
            }

            await saveChosenPin(templateId, store);

            // ── Assets ───────────────────────────────────────────────────────────
            const existingAssetIds: string[] = (current?.templateAssets ?? [])
              .map((ta: any) => ta.assetId)
              .filter(Boolean);
            // Fallback: treat items with talent/equipment icons as assets when resourceType is missing
            const desiredAssets = store.baseItems.filter(
              (i) =>
                i.resourceType === "asset" ||
                (!i.resourceType &&
                  (TALENT_ICONS.includes(i.icon) ||
                    i.icon === "speaker" ||
                    i.icon === "inventory_2")),
            );
            const desiredAssetIds = desiredAssets.map((a) => a.id);
            for (const aId of existingAssetIds) {
              if (!desiredAssetIds.includes(aId)) {
                try {
                  await api.delete(
                    `/event-templates/${templateId}/assets/${aId}`,
                  );
                } catch (e) {
                  console.error("[syncInclusions] remove asset failed", e);
                }
              }
            }
            for (const asset of desiredAssets) {
              if (!existingAssetIds.includes(asset.id)) {
                try {
                  await api.post(`/event-templates/${templateId}/assets`, {
                    assetId: asset.id,
                    quantity: 1,
                    agreedPrice: asset.agreedPrice ?? asset.cost,
                    isOptional: asset.isOptional ?? false,
                  });
                } catch (e: any) {
                  console.error(
                    "[syncInclusions] attach asset failed",
                    asset.name,
                    e?.response?.data ?? e,
                  );
                }
              }
            }

            // ── Services ─────────────────────────────────────────────────────────
            const existingServiceIds: string[] = (
              current?.templateServices ?? []
            )
              .map((ts: any) => ts.serviceId)
              .filter(Boolean);
            // Fallback: treat items with service icons as services when resourceType is missing
            // Talent comes from `/service` too, so it's saved as a service
            // line; leaving it out dropped every Talent pick (app#469).
            const desiredServices = store.baseItems.filter(
              (i) =>
                i.resourceType === "service" ||
                i.resourceType === "talent" ||
                (!i.resourceType &&
                  !VENUE_ICONS.includes(i.icon) &&
                  !TALENT_ICONS.includes(i.icon) &&
                  i.icon !== "speaker" &&
                  i.icon !== "inventory_2"),
            );
            const desiredServiceIds = desiredServices.map((s) => s.id);
            for (const sId of existingServiceIds) {
              if (!desiredServiceIds.includes(sId)) {
                try {
                  await api.delete(
                    `/event-templates/${templateId}/services/${sId}`,
                  );
                } catch (e) {
                  console.error("[syncInclusions] remove service failed", e);
                }
              }
            }
            for (const service of desiredServices) {
              if (!existingServiceIds.includes(service.id)) {
                try {
                  await api.post(`/event-templates/${templateId}/services`, {
                    serviceId: service.id,
                    agreedPrice: service.agreedPrice ?? service.cost,
                    isOptional: service.isOptional ?? false,
                  });
                } catch (e: any) {
                  console.error(
                    "[syncInclusions] attach service failed",
                    service.name,
                    e?.response?.data ?? e,
                  );
                }
              }
            }
          } catch (e: any) {
            console.error(
              "[syncInclusions] outer error",
              e?.response?.data ?? e,
            );
          }
        }

        store.setSaveStatus("saved");
        if (!opts?.silent) toast.success("Draft saved");
        return true;
      } catch (error: unknown) {
        store.setSaveStatus("error");
        const errMsg =
          (error as { response?: { data?: { message?: string } } })?.response
            ?.data?.message || "Failed to save draft";
        if (!opts?.silent) toast.error(errMsg);
        return false;
      } finally {
        store.setIsSubmitting(false);
      }
    },
    [store, uploadFile],
  );

  // Keep a stable ref to handleSaveDraft so the auto-save timer always calls the latest version
  const saveDraftRef = useRef(handleSaveDraft);
  useEffect(() => {
    saveDraftRef.current = handleSaveDraft;
  });

  const changedRef = useRef(false);
  // Auto-save: fire 2 seconds after the user stops editing any tracked field
  useEffect(() => {
    if (savedAs === null) changedRef.current = false;
    if (!store.eventTitle || savedAs === null) return;
    if (savedAs !== undefined && !changedRef.current) {
      if (savedAs === builderSnapshot()) return;
      // From here on, putting a field back is a change to save too.
      changedRef.current = true;
    }
    const timer = setTimeout(() => {
      saveDraftRef.current({ silent: true });
    }, 2000);
    return () => clearTimeout(timer);
  }, [
    store.eventTitle,
    store.description,
    store.category,
    store.date,
    store.location,
    store.maxAttendees,
    store.billing,
    store.eventPrice,
    store.cancellationPolicyId,
    store.targetCity,
    store.targetState,
    store.targetCountry,
    store.lat,
    store.lng,
    store.baseItems,
    savedAs,
  ]);

  const handlePublish = useCallback(async () => {
    // 1. Validation
    const missing: string[] = [];
    if (!store.eventTitle) missing.push("Event Title");
    if (!store.category) missing.push("Category");
    if (store.category === "Other" && !store.categoryOther.trim()) {
      missing.push("Event Category (please specify)");
    }
    if (missing.length > 0) {
      toast.error(`Please fill in: ${missing.join(", ")}`);
      return;
    }
    const limitMsg = firstLimitError({
      name: store.eventTitle,
      description: store.description,
      descriptionMax: EVENT_DESCRIPTION_MAX,
      quantity: store.maxAttendees > 0 ? store.maxAttendees : undefined,
    });
    if (limitMsg) {
      toast.error(limitMsg);
      return;
    }
    const pricingMsg = eventPriceError(store);
    if (pricingMsg) {
      toast.error(pricingMsg);
      return;
    }

    // No fallback to realResources.venue[0]: publishing must use the venue
    // the organizer actually chose, never a silently-picked default — see
    // the venue-affiliation gating work this replaced.
    const venueItem = store.baseItems.find(
      (i) => i.resourceType === "venue" || VENUE_ICONS.includes(i.icon),
    );
    // A venue or one of the host's own Places (api#520).
    if (!venueItem && !store.placeId) {
      toast.error("Please choose a venue or one of your places for your event");
      return;
    }
    if (needsPin(store) && venueSpot(store.baseItems)) {
      toast.error("Choose a new map pin for your event first");
      return;
    }

    store.setIsSubmitting(true);
    try {
      // 2. Prepare Payload
      const safeEventTypeMapping: Record<string, string> = {
        corporate: "corporate",
        birthday: "birthday",
        wedding: "wedding",
        social: "social",
        other: "other",
      };

      const rawCategory = store.category.toLowerCase().replace(/\s+/g, "_");
      const eventType = safeEventTypeMapping[rawCategory] || "other";

      // Upload gallery images
      const uploadedIds: string[] = [];
      for (const item of store.gallery) {
        if (item.fileId) {
          uploadedIds.push(item.fileId);
        } else if (item.file) {
          const result = await uploadFile(item.file);
          if (result) {
            store.updateGalleryItemFileId(item.id, result.fileId);
            uploadedIds.push(result.fileId);
          }
        }
      }

      const publishDescription = withCategoryOtherNote(
        store.description,
        store.category,
        store.categoryOther,
      );
      const payload: Record<string, unknown> = {
        name: store.eventTitle,
        description: publishDescription || "Event created via Creator Studio.",
        category: eventType,
        isPublic: false,
        // Per day or per event, and the event price (api#858).
        ...packagePricingPayload(store),
        // Booking windows (api#675); null clears a date.
        priorityOpenAt: store.priorityOpenAt,
        publicOpenAt: store.publicOpenAt,
        targetCity: store.targetCity || undefined,
        targetState: store.targetState || undefined,
        targetCountry: store.targetCountry || undefined,
        lat: store.lat ?? undefined,
        lng: store.lng ?? undefined,
        cancellationPolicyId: store.cancellationPolicyId || undefined,
        ...(uploadedIds.length > 0 ? { imgIds: uploadedIds } : {}),
      };

      // 3. Create or update event template
      const response = store.draftId
        ? await api.put(`/event-templates/${store.draftId}`, {
            ...payload,
            isPublic: false,
          })
        : await api.post("/event-templates", payload);
      const created =
        response.data?.template ?? response.data?.data ?? response.data;

      if (created?.id) {
        // 4. Attach the venue. Every event has one (api#477), so a failure
        //    stops here with the API's reason instead of a false "published".
        const placeOnRecord: string | null =
          created.placeId ?? created.place?.id ?? null;
        if (store.placeId) {
          // At a Place: no venue line may stay (api#520).
          const currentResp = await api.get(`/event-templates/${created.id}`);
          const current = currentResp.data?.template ?? currentResp.data;
          for (const line of current?.templateVenues ?? []) {
            if (line?.venueId) {
              await api.delete(
                `/event-templates/${created.id}/venues/${line.venueId}`,
              );
            }
          }
          if (placeOnRecord !== store.placeId) {
            await api.put(`/event-templates/${created.id}/place`, {
              placeId: store.placeId,
            });
          }
        } else if (placeOnRecord) {
          await api.delete(`/event-templates/${created.id}/place`);
        }
        if (venueItem?.id && !store.placeId) {
          await api.post(`/event-templates/${created.id}/venues`, {
            venueId: venueItem.id,
            agreedPrice: venueItem.agreedPrice ?? venueItem.cost,
            isOptional: false,
          });
        }
        await saveChosenPin(created.id, store);
        // 5. Attach the other package lines via association endpoints
        try {
          for (const item of store.baseItems) {
            if (item.resourceType === "asset" && item.id) {
              await api.post(`/event-templates/${created.id}/assets`, {
                assetId: item.id,
                quantity: 1,
                agreedPrice: item.agreedPrice ?? item.cost,
                isOptional: item.isOptional ?? false,
              });
            } else if (
              (item.resourceType === "service" ||
                item.resourceType === "talent") &&
              item.id
            ) {
              // Talent is a `/service` listing too (app#469).
              await api.post(`/event-templates/${created.id}/services`, {
                serviceId: item.id,
                agreedPrice: item.agreedPrice ?? item.cost,
                isOptional: item.isOptional ?? false,
              });
            }
          }
        } catch {
          // Other package lines are best-effort — the package and its venue are saved
        }

        if (venueItem && !store.placeId && isRequestVenue(venueItem)) {
          toast.success("Event template saved", {
            description: `${venueItem.name}'s Mayor has been asked to join. You can submit it for review once they accept.`,
          });
        } else {
          toast.success("Event template published!");
        }
        setTimeout(() => {
          router.push("/creator-dashboard");
          store.reset();
        }, 1500);
      }
    } catch (error: unknown) {
      console.error("Publishing error:", error);
      const errMsg =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message || "Failed to publish event";
      toast.error(errMsg);
    } finally {
      store.setIsSubmitting(false);
    }
  }, [store, router, uploadFile]);

  /** Holds the package at one of the host's Places: no venue then. */
  const selectPlace = useCallback(
    (placeId: string | null) => {
      if (placeId) {
        for (const i of store.baseItems) {
          if (i.resourceType === "venue" || VENUE_ICONS.includes(i.icon)) {
            store.removeBaseItem(i.id);
          }
        }
      }
      store.setPlaceId(placeId);
    },
    [store],
  );

  return {
    // State
    ...store,
    filteredResources,
    financials,
    blueprintHealth,

    // Handlers
    handleDragStart,
    handleDragOver,
    handleDragLeave,
    handleDrop,
    addResourceToCore,
    addImageToGallery,
    handleBack,
    handleSaveDraft,
    handlePublish,
    selectPlace,
  };
}
