"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import type { EventTemplateDetail } from "@/features/event/api/event-templates";
import { InclusionItem } from "../_components/EventInclusions";

export function formatEventDate(dateStr: string | null | undefined) {
  if (!dateStr) return null;
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return null;
  return (
    d.toLocaleDateString(undefined, {
      weekday: "long",
      year: "numeric",
      month: "long",
      day: "numeric",
    }) +
    " · " +
    d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
    })
  );
}

export function useEventDetail(
  eventId: string | undefined,
  isPreview: boolean,
  initialTemplate?: EventTemplateDetail | null,
) {
  const router = useRouter();
  const [template, setTemplate] = useState<EventTemplateDetail | null>(
    initialTemplate ?? null,
  );
  const [loadError, setLoadError] = useState<string | null>(null);
  const [cancellationPolicy, setCancellationPolicy] = useState<{
    name: string;
    description: string;
  } | null>(null);
  const [clientMounted, setClientMounted] = useState(false);
  const storeItems = useEventBuilderStore((s) => s.baseItems);

  useEffect(() => {
    setClientMounted(true);
  }, []);

  useEffect(() => {
    window.scrollTo(0, 0);
    if (!eventId) return;
    const id = eventId;
    if (isPreview) {
      import("@/features/booking/api/bookings").then(({ getOwnTemplate }) => {
        getOwnTemplate(id)
          .then((data) => {
            if (!data) {
              setLoadError("Template not found.");
              return;
            }
            setTemplate(data);
          })
          .catch((err) =>
            setLoadError(
              err?.response?.data?.message ?? "Failed to load preview.",
            ),
          );
      });
    } else if (!initialTemplate) {
      import("@/features/booking/api/bookings").then(
        ({ getPublicTemplate }) => {
          getPublicTemplate(id)
            .then((data) => {
              if (!data) {
                setLoadError("Template not found.");
                return;
              }
              setTemplate(data);
            })
            .catch((err) =>
              setLoadError(
                err?.response?.data?.message ?? "Failed to load event.",
              ),
            );
        },
      );
    }
  }, [eventId, isPreview, initialTemplate]);

  // Fetch cancellation policy details when the template has one
  useEffect(() => {
    const policyId = template?.cancellationPolicyId;
    if (!policyId) {
      setCancellationPolicy(null);
      return;
    }
    import("@/features/cancellation-policy/api/cancellation-policies").then(
      ({ fetchCancellationPolicyById }) => {
        fetchCancellationPolicyById(policyId)
          .then((p) =>
            setCancellationPolicy({ name: p.name, description: p.description }),
          )
          .catch(() =>
            setCancellationPolicy({
              name: "Custom Policy",
              description: "A cancellation policy applies to this event.",
            }),
          );
      },
    );
  }, [template?.cancellationPolicyId]);

  /* ── Derived data ── */
  const firstVenue = template?.templateVenues?.[0]?.venue;
  // A venue (api#477) or the owner's Place (api#520): named wherever the
  // location shows. A Place comes with its name and city only.
  const site = firstVenue ?? template?.place ?? undefined;
  const location =
    [
      site?.name,
      [template?.targetCity, template?.targetState]
        .filter(Boolean)
        .join(", ") || (firstVenue ? "" : (template?.place?.city ?? "")),
    ]
      .filter(Boolean)
      .join(" · ") || null;
  const mapLat: number | null = firstVenue?.lat ?? template?.lat ?? null;
  const mapLng: number | null = firstVenue?.lng ?? template?.lng ?? null;

  const storePrice = storeItems.reduce(
    (acc, item) => acc + (item.agreedPrice ?? item.cost),
    0,
  );
  const estimated = template?.estimatedTotal ?? 0;
  const price: number =
    isPreview && storePrice > 0 ? storePrice : estimated > 0 ? estimated : 0;
  // The share of `price` that is the platform fee, when the API told us —
  // only for its own estimate, which already includes it. A preview priced
  // from the builder's items has no fee in it yet.
  const platformFee: number | null =
    price === estimated && price > 0 && template?.platformFeeAmount != null
      ? Number(template.platformFeeAmount)
      : null;

  const eventDate = formatEventDate(template?.date);
  const isDraft =
    template?.status === "draft" || template?.status === "pending";

  const dbInclusions: InclusionItem[] = [
    ...(template?.templateVenues ?? []).map((v) => ({
      name: v.venue?.name ?? "Venue",
      icon: "apartment",
      desc: v.venue?.description ?? "",
      imageUrl: v.venue?.images?.[0]?.url ?? undefined,
    })),
    ...(template?.templateAssets ?? []).map((a) => ({
      name: a.asset?.name ?? "Asset",
      icon: "category",
      desc: a.asset?.description ?? "",
      imageUrl: a.asset?.images?.[0]?.url ?? undefined,
    })),
    ...(template?.templateServices ?? []).map((s) => ({
      name: s.service?.name ?? "Service",
      icon: "star",
      desc: s.service?.description ?? "",
      imageUrl: s.service?.images?.[0]?.url ?? undefined,
    })),
  ];

  const inclusions: InclusionItem[] =
    isPreview && clientMounted && storeItems.length > 0
      ? storeItems.map((item) => ({
          name: item.name,
          icon: item.icon,
          desc: item.desc ?? "",
          imageUrl: item.imageUrl,
        }))
      : dbInclusions;

  return {
    template,
    loadError,
    price,
    platformFee,
    inclusions,
    cancellationPolicy,
    eventDate,
    location,
    mapLat,
    mapLng,
    isDraft,
    router,
  };
}
