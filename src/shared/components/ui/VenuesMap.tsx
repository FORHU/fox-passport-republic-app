"use client";

import React, { useEffect, useRef, useCallback, useState } from "react";
import { Mountain } from "lucide-react";
import { MapBoxView } from "@/shared/components/ui/MapBoxView";
import {
  LocationSearchControl,
  LocationSearchResult,
} from "@/shared/components/ui/LocationSearchControl";
import { useUserLocation } from "@/shared/hooks/useUserLocation";
import { createGeoCircle } from "@/shared/lib/geoCircle";
import { getEffectiveMapboxToken } from "@/shared/lib/mapbox";
import { useMapThemeStore } from "@/shared/store/useMapThemeStore";
import "mapbox-gl/dist/mapbox-gl.css";

const TERRAIN_DEM_SOURCE_ID = "venues-map-mapbox-dem";
const SKY_LAYER_ID = "venues-map-sky";
const BUILDINGS_LAYER_ID = "venues-map-3d-buildings";

const POLYGON_SOURCE_ID = "venues-map-polygons";
const HOME_SOURCE_ID = "venues-map-home-radius";
const HOME_RADIUS_KM = 20;
const DEFAULT_CENTER: [number, number] = [120.9842, 14.5995]; // Manila
const ACCENT_COLOR = "#C4E85A";
const SELECTED_COLOR = "#ffffff";
// The "you are here" radius is drawn in the accent color while the current
// viewport actually contains the foxer's real location, and switches to this
// amber the moment they search/pan somewhere else — a visual reminder that
// what's on screen isn't where they actually are.
const HOME_COLOR = ACCENT_COLOR;
const AWAY_COLOR = "#D99A26";

// One color per venue type, shared by every map in the app — admin, the
// public browse map, and the foxer's reference layer while drawing a new
// venue — so "what kind of place is this" reads the same regardless of
// which surface you're looking at it from.
export const CATEGORY_COLORS: Record<string, string> = {
  indoor: "#C4E85A",
  outdoor: "#C4E85A",
  hotel: "#A3A8F5",
  beach_resort: "#A3A8F5",
  garden: "#C4E85A",
  mix: "#B4B8F8",
  other: "#A9AFBB",
};
const DEFAULT_CATEGORY_COLOR = "#A9AFBB";

export const CATEGORY_LABELS: Record<string, string> = {
  indoor: "Indoor",
  outdoor: "Outdoor",
  hotel: "Hotel",
  beach_resort: "Beach Resort",
  garden: "Garden",
  mix: "Mixed",
  other: "Other",
};

export function getCategoryColor(category?: string | null): string {
  if (!category) return DEFAULT_CATEGORY_COLOR;
  return CATEGORY_COLORS[category] ?? DEFAULT_CATEGORY_COLOR;
}

/** Share of the category hue in a badge's tint and edge. */
export const CATEGORY_BADGE_TINT = 18;
export const CATEGORY_BADGE_EDGE = 45;

/**
 * Inline style for a venue-type badge ("INDOOR", "HOTEL" …). The raw hues
 * are pale — fine as text on dark, about 1.3:1 on white — so the text mixes
 * in ink by --category-ink-mix (0% dark, 62% light, set in globals.css).
 * CATEGORY_COLORS itself stays literal hex for the Mapbox pin paint.
 * `onPhoto` tints the card surface instead of transparent, so the badge stays
 * readable over any image.
 */
export function categoryBadgeStyle(
  category?: string | null,
  { onPhoto = false }: { onPhoto?: boolean } = {},
): React.CSSProperties {
  const color = getCategoryColor(category);
  const base = onPhoto ? "var(--surface)" : "transparent";
  return {
    color: `color-mix(in srgb, ${color}, #15171C var(--category-ink-mix, 0%))`,
    backgroundColor: `color-mix(in srgb, ${color} ${CATEGORY_BADGE_TINT}%, ${base})`,
    border: `1px solid color-mix(in srgb, ${color} ${CATEGORY_BADGE_EDGE}%, transparent)`,
  };
}

export interface MapVenue {
  id: string;
  name: string;
  lat: number | null | undefined;
  lng: number | null | undefined;
  boundary?: [number, number][] | null;
  /** Drives the pin/shape color — see CATEGORY_COLORS. */
  category?: string | null;
  /** Shown as a circular photo inside the pin, when the foxer has uploaded
   * one. Falls back to a plain colored dot otherwise. */
  imageUrl?: string | null;
  /** Optional small badge under the name in the click popup, e.g. status. */
  subtitle?: string;
}

export type ViewportChangeReason = "user" | "selection" | "resize";

// Mapbox event data attached to the camera moves VenuesMap makes on its own
// for `selectedVenueId`; it comes back on the resulting `moveend` event.
const SELECTION_MOVE = { fpReason: "selection" } as const;

export interface VenuesMapProps {
  venues: MapVenue[];
  /** Fit the camera to every venue's extent. Off by default for a general
   * "browse everything" view — fitting tight to whatever's in the list
   * fights the user for the zoom level they actually want; only turn it on
   * for a small, deliberately-bounded set (e.g. one venue's own shape). */
  fitToContent?: boolean;
  center?: [number, number];
  zoom?: number;
  /** Controlled selection — e.g. from a paired list. Flies/fits the camera
   * to this venue and highlights its pin/shape. */
  selectedVenueId?: string | null;
  onVenueClick?: (id: string) => void;
  /** Callback when a building cluster with multiple venues/events is clicked */
  onBuildingClick?: (venues: MapVenue[]) => void;
  /** Fires after every camera move. `reason` says why the camera moved:
   * `"user"` (pan/zoom/cluster click), `"selection"` (flying to or back from
   * `selectedVenueId`), or `"resize"` (the container changed size). A paired
   * list can ignore the latter two so they don't reset what it shows. */
  onViewportChange?: (
    bounds: {
      north: number;
      south: number;
      east: number;
      west: number;
    },
    meta: { reason: ViewportChangeReason },
  ) => void;
  className?: string;
  /** Show Mapbox's built-in "find my location" control (top-right). */
  showGeolocate?: boolean;
  /** Show the country search control (top-left) for jumping the view
   * somewhere other than the foxer's own location. */
  showLocationSearch?: boolean;
  /** Fired when a country/city is picked from the location search — lets a
   * parent scope its own venue queries to that place instead of whatever
   * the camera happens to be showing pixel-for-pixel. */
  onLocationSelect?: (result: LocationSearchResult) => void;
  /** Fired when the location search is cleared back to empty. */
  onLocationClear?: () => void;
}

let pinIdCounter = 0;

/**
 * Custom pin element for building complexes or locations hosting multiple
 * spaces/events at the same coordinate. Displays building icon and count badge.
 */
export function createBuildingClusterPinElement(
  count: number,
  selected = false,
): HTMLDivElement {
  const glow = selected
    ? `drop-shadow(0 0 6px rgba(0,0,0,0.75))`
    : `drop-shadow(0 0 6px rgba(0,0,0,0.75))`;
  const el = document.createElement("div");
  // Mapbox updates this element's transform on every camera frame. A CSS
  // transform transition makes the cluster visibly trail behind while panning.
  el.style.cssText = `cursor: pointer; filter: ${glow};`;

  el.innerHTML = `
    <div style="display:inline-flex;align-items:center;background:#111317;border:2px solid ${selected ? "#C4E85A" : "#D99A26"};border-radius:999px;padding:3px 8px 3px 6px;box-shadow:0 6px 18px rgba(0,0,0,0.85);gap:5px;transform:translateY(-10px);">
      <div style="width:20px;height:20px;border-radius:50%;background:${selected ? "#C4E85A" : "rgba(217,154,38,0.25)"};color:${selected ? "#000" : "#D99A26"};display:flex;align-items:center;justify-content:center;font-size:12px;font-weight:900;">
        🏢
      </div>
      <span style="font-size:11px;font-weight:800;color:#fff;letter-spacing:0.02em;white-space:nowrap;">
        ${count} <span style="font-size:9px;color:${selected ? "#C4E85A" : "#D99A26"};text-transform:uppercase;font-weight:900;">spaces/events</span>
      </span>
    </div>
  `;
  return el;
}

// One consistent pin design, shared everywhere a venue needs a point marker
// instead of a drawn shape. Solid-fill in the venue's category color (not
// the dark-with-outline look of a generic map pin), with the same soft neon
// glow used on button hovers elsewhere
// (``), and — when the foxer uploaded
// one — the venue's own photo cropped into the circle instead of a plain
// dot, so a pin actually shows what's there rather than just where.
// Selected pins are drawn bigger with a white ring rather than recoloring
// entirely, so the category color (the whole point of this design) doesn't
// disappear at exactly the moment you're inspecting one venue.
export function createPinElement(
  color: string = ACCENT_COLOR,
  imageUrl?: string | null,
  selected = false,
): HTMLDivElement {
  const w = selected ? 38 : 28;
  const h = selected ? 48 : 36;
  const glow = `drop-shadow(0 0 6px rgba(0,0,0,0.6))`;
  const ringColor = selected ? SELECTED_COLOR : "#111317";
  const ringWidth = selected ? 2.5 : 1.5;
  const clipId = `pin-clip-${++pinIdCounter}`;
  const el = document.createElement("div");
  el.style.cssText = `width: ${w}px; height: ${h}px; cursor: pointer; filter: ${glow};`;

  let safeUrl: string | null = null;
  if (typeof imageUrl === "string" && imageUrl.trim().length > 0) {
    safeUrl = imageUrl.trim();
  } else if (imageUrl && typeof imageUrl === "object") {
    const candidate = (imageUrl as any).url || (imageUrl as any).imageUrl;
    if (typeof candidate === "string" && candidate.trim().length > 0) {
      safeUrl = candidate.trim();
    }
  }

  const photo = safeUrl
    ? `<clipPath id="${clipId}"><circle cx="14" cy="13.5" r="8"/></clipPath>
       <image href="${escapeHtml(safeUrl)}" x="6" y="5.5" width="16" height="16"
         preserveAspectRatio="xMidYMid slice" clip-path="url(#${clipId})"/>
       <circle cx="14" cy="13.5" r="8" fill="none" stroke="#111317" stroke-width="1"/>`
    : `<circle cx="14" cy="13.5" r="5" fill="#111317"/>`;

  el.innerHTML = `
    <svg width="${w}" height="${h}" viewBox="0 0 28 36" fill="none" xmlns="http://www.w3.org/2000/svg">
      <defs></defs>
      <path d="M14 35C14 35 26.5 20.8 26.5 13.5C26.5 6.6 20.9 1 14 1C7.1 1 1.5 6.6 1.5 13.5C1.5 20.8 14 35 14 35Z"
        fill="${color}" stroke="${ringColor}" stroke-width="${ringWidth}"/>
      ${photo}
    </svg>
  `;
  return el;
}

// Mapbox "match" expression: picks a fill/line color off each feature's
// `category` property, built once from the same CATEGORY_COLORS map the
// pins use, so a venue's shape and its pin are always the same color.
export function categoryColorExpression(): any[] {
  const expr: any[] = ["match", ["get", "category"]];
  for (const [key, color] of Object.entries(CATEGORY_COLORS)) {
    expr.push(key, color);
  }
  expr.push(DEFAULT_CATEGORY_COLOR);
  return expr;
}

function polygonFeature(ring: [number, number][], properties: object) {
  return {
    type: "Feature" as const,
    properties,
    geometry: {
      type: "Polygon" as const,
      coordinates: [[...ring, ring[0]]],
    },
  };
}

import Supercluster from "supercluster";

export function VenuesMap({
  venues,
  fitToContent = false,
  center,
  zoom = 6,
  selectedVenueId,
  onVenueClick,
  onBuildingClick,
  onViewportChange,
  className = "h-96 w-full rounded-2xl overflow-hidden",
  showGeolocate = true,
  showLocationSearch = true,
  onLocationSelect,
  onLocationClear,
}: VenuesMapProps) {
  const mapRef = useRef<any>(null);
  const mapboxglRef = useRef<any>(null);
  const markersRef = useRef<any[]>([]);
  // Terrain/3D view is only offered when a real Mapbox token is configured —
  // the raster Carto fallback style has no DEM/building sources to extrude,
  // and requesting the mapbox-dem tileset without a token would 401 and trip
  // setupMapboxFallback's style swap, wiping the map out from under the user.
  const hasMapboxToken = !!getEffectiveMapboxToken();
  const [is3D, setIs3D] = useState(false);
  // Read by the style.load handler: a dark/light switch drops the terrain,
  // sky and building layers, and 3D should survive it.
  const is3DRef = useRef(false);
  useEffect(() => {
    is3DRef.current = is3D;
  }, [is3D]);
  const spiderMarkersRef = useRef<any[]>([]);
  const homeMarkerRef = useRef<any>(null);
  const homeMarkerElRef = useRef<HTMLDivElement | null>(null);

  // The foxer's real, detected location — kept separate from `center`/`zoom`
  // (which drive what's actually on screen) so the map can tell the two
  // apart and recolor the "you are here" radius accordingly.
  const { coords: homeCoords, isLoading: homeLoading } = useUserLocation();
  const homeCoordsRef = useRef(homeCoords);
  const homeReadyRef = useRef(false);

  // Supercluster for zoom-based clustering of huge areas
  const clusterIndexRef = useRef(
    new Supercluster({
      radius: 60,
      maxZoom: 13,
    }),
  );

  // Read inside callbacks via refs so venues/selection updates don't tear down
  // the entire map canvas.
  const venuesRef = useRef(venues);
  const selectedIdRef = useRef(selectedVenueId);
  const onVenueClickRef = useRef(onVenueClick);
  const onBuildingClickRef = useRef(onBuildingClick);
  const onViewportChangeRef = useRef(onViewportChange);
  const onLocationSelectRef = useRef(onLocationSelect);
  const onLocationClearRef = useRef(onLocationClear);
  const everSelectedRef = useRef(false);
  // Set whenever `venues` changes so `render()` knows to rebuild the
  // Supercluster index; a selection-only re-render (same venue set) can then
  // skip re-indexing every pin from scratch.
  const venuesDirtyRef = useRef(true);

  useEffect(() => {
    venuesRef.current = venues;
    onVenueClickRef.current = onVenueClick;
    onBuildingClickRef.current = onBuildingClick;
    onViewportChangeRef.current = onViewportChange;
    onLocationSelectRef.current = onLocationSelect;
    onLocationClearRef.current = onLocationClear;
    venuesDirtyRef.current = true;
  }, [
    venues,
    onVenueClick,
    onBuildingClick,
    onViewportChange,
    onLocationSelect,
    onLocationClear,
  ]);

  useEffect(() => {
    homeCoordsRef.current = homeCoords;
    homeReadyRef.current = !homeLoading;
    mapRef.current?.__renderHome?.();
  }, [homeCoords, homeLoading]);

  const handleMapReady = useCallback(
    (map: any, mapboxgl: any) => {
      mapRef.current = map;
      mapboxglRef.current = mapboxgl;

      const openPopup = (venue: MapVenue, lngLat: [number, number]) => {
        new mapboxgl.Popup({ closeButton: true, offset: 12 })
          .setLngLat(lngLat)
          .setHTML(
            `<div style="font-family:inherit;padding:2px 4px;">
              <div style="color:#111317;font-weight:700;font-size:13px;">${escapeHtml(venue.name)}</div>
              ${venue.subtitle ? `<div style="color:#555;font-size:11px;margin-top:2px;">${escapeHtml(venue.subtitle)}</div>` : ""}
            </div>`,
          )
          .addTo(map);
      };

      const openBuildingPopup = (cluster: {
        lat: number;
        lng: number;
        venues: MapVenue[];
      }) => {
        const popupContent = document.createElement("div");
        popupContent.style.cssText =
          "font-family:inherit;min-width:230px;max-width:280px;padding:4px;";

        const itemsHtml = cluster.venues
          .map(
            (v) => `
          <div class="building-popup-item" data-id="${escapeHtml(v.id)}" style="display:flex;align-items:center;justify-content:space-between;gap:8px;padding:6px 8px;background:rgba(255,255,255,0.06);border:1px solid rgba(255,255,255,0.08);border-radius:10px;cursor:pointer;margin-bottom:4px;transition:background 0.15s;">
            <div style="min-width:0;flex:1;">
              <div style="font-weight:800;font-size:12px;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(v.name)}</div>
              ${v.subtitle ? `<div style="font-size:10px;color:#A9AFBB;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${escapeHtml(v.subtitle)}</div>` : ""}
            </div>
            <span style="font-size:10px;font-weight:800;color:#C4E85A;background:rgba(196,232,90,0.12);padding:2px 7px;border-radius:6px;border:1px solid rgba(196,232,90,0.3);white-space:nowrap;">View</span>
          </div>`,
          )
          .join("");

        popupContent.innerHTML = `
          <div style="display:flex;align-items:center;justify-content:space-between;gap:6px;padding-bottom:6px;border-bottom:1px solid rgba(255,255,255,0.1);margin-bottom:8px;">
            <div style="display:flex;align-items:center;gap:5px;">
              <span style="font-size:14px;">🏢</span>
              <span style="font-size:11px;font-weight:900;text-transform:uppercase;color:#C4E85A;">Building Complex</span>
            </div>
            <span style="font-size:10px;font-weight:800;background:#262A31;color:#D99A26;padding:1px 6px;border-radius:99px;">${cluster.venues.length} spaces/events</span>
          </div>
          <div style="max-height:180px;overflow-y:auto;padding-right:2px;">
            ${itemsHtml}
          </div>
        `;

        popupContent.querySelectorAll(".building-popup-item").forEach((el) => {
          el.addEventListener("click", () => {
            const id = el.getAttribute("data-id");
            if (id) {
              onVenueClickRef.current?.(id);
            }
          });
        });

        new mapboxgl.Popup({ closeButton: true, offset: 14 })
          .setLngLat([cluster.lng, cluster.lat])
          .setDOMContent(popupContent)
          .addTo(map);
      };

      // Defined once (not inside `render`) and bound to the map exactly
      // once below — `render` re-runs on every venues/selection change, and
      // a listener created fresh each time can never be `off()`'d by a
      // later render (different function reference), so redefining it
      // inside `render` would leak one more permanent click listener per
      // re-render for the life of the map.
      const clearSpiderMarkers = () => {
        spiderMarkersRef.current.forEach((m) => m.remove());
        spiderMarkersRef.current = [];
      };
      map.on("click", clearSpiderMarkers);

      // `preserveSpiderMarkers` is set by the selection-only re-render below
      // — clicking a building cluster fans it out AND selects its first
      // venue, and that selection change itself triggers a re-render here.
      // Without this flag, that self-triggered re-render would wipe the fan
      // out from under the click that just opened it, a frame or two after
      // it appeared.
      const render = (opts: { preserveSpiderMarkers?: boolean } = {}) => {
        if (!map.isStyleLoaded()) return;

        markersRef.current.forEach((m) => m.remove());
        markersRef.current = [];
        if (!opts.preserveSpiderMarkers) {
          spiderMarkersRef.current.forEach((m) => m.remove());
          spiderMarkersRef.current = [];
        }

        const selectedId = selectedIdRef.current;
        const withBoundary = venuesRef.current.filter(
          (v) => Array.isArray(v.boundary) && v.boundary.length >= 3,
        );
        const withPin = venuesRef.current.filter(
          (v) => v.lat != null && v.lng != null,
        );

        const polygonData = {
          type: "FeatureCollection" as const,
          features: withBoundary.map((v) =>
            polygonFeature(v.boundary as [number, number][], {
              id: v.id,
              name: v.name,
              category: v.category ?? "other",
              selected: v.id === selectedId,
            }),
          ),
        };

        const polySource: any = map.getSource(POLYGON_SOURCE_ID);
        if (polySource) {
          polySource.setData(polygonData);
        } else {
          map.addSource(POLYGON_SOURCE_ID, {
            type: "geojson",
            data: polygonData,
          });
          map.addLayer({
            id: `${POLYGON_SOURCE_ID}-fill`,
            type: "fill",
            source: POLYGON_SOURCE_ID,
            paint: {
              "fill-color": [
                "case",
                ["get", "selected"],
                SELECTED_COLOR,
                categoryColorExpression() as any,
              ],
              "fill-opacity": ["case", ["get", "selected"], 0.25, 0.12],
            },
          });
          map.addLayer({
            id: `${POLYGON_SOURCE_ID}-halo`,
            type: "line",
            source: POLYGON_SOURCE_ID,
            paint: {
              "line-color": "#111317",
              "line-width": 5,
              "line-opacity": 0.6,
            },
            layout: { "line-join": "round", "line-cap": "round" },
          });
          map.addLayer({
            id: `${POLYGON_SOURCE_ID}-line`,
            type: "line",
            source: POLYGON_SOURCE_ID,
            paint: {
              "line-color": [
                "case",
                ["get", "selected"],
                SELECTED_COLOR,
                categoryColorExpression() as any,
              ],
              "line-width": ["case", ["get", "selected"], 3, 2],
            },
            layout: { "line-join": "round", "line-cap": "round" },
          });
          map.on("click", `${POLYGON_SOURCE_ID}-fill`, (e: any) => {
            const feature = e.features?.[0];
            const venue = withBoundary.find(
              (v) => v.id === feature?.properties?.id,
            );
            if (!venue) return;
            openPopup(venue, [e.lngLat.lng, e.lngLat.lat]);
            onVenueClickRef.current?.(venue.id);
          });
          map.on(
            "mouseenter",
            `${POLYGON_SOURCE_ID}-fill`,
            () => (map.getCanvas().style.cursor = "pointer"),
          );
          map.on(
            "mouseleave",
            `${POLYGON_SOURCE_ID}-fill`,
            () => (map.getCanvas().style.cursor = ""),
          );
        }

        // Group pins that share the same building/coordinate (threshold ~15 meters)
        interface LocationCluster {
          lat: number;
          lng: number;
          venues: MapVenue[];
        }

        if (venuesDirtyRef.current) {
          const geojsonPoints = withPin.map((v) => ({
            type: "Feature" as const,
            properties: { venue: v },
            geometry: {
              type: "Point" as const,
              coordinates: [v.lng as number, v.lat as number],
            },
          }));
          clusterIndexRef.current.load(geojsonPoints);
          venuesDirtyRef.current = false;
        }

        const bounds = map.getBounds();
        const bbox: [number, number, number, number] = [
          bounds.getWest(),
          bounds.getSouth(),
          bounds.getEast(),
          bounds.getNorth(),
        ];
        const currentZoom = Math.floor(map.getZoom());
        const clusteredFeatures = clusterIndexRef.current.getClusters(
          bbox,
          currentZoom,
        );

        const clusters: LocationCluster[] = [];
        const superclusters: any[] = [];

        clusteredFeatures.forEach((feature: any) => {
          if (feature.properties.cluster) {
            superclusters.push(feature);
          } else {
            const venue = feature.properties.venue;
            const vLat = venue.lat as number;
            const vLng = venue.lng as number;
            const match = clusters.find(
              (c) =>
                Math.abs(c.lat - vLat) < 0.00015 &&
                Math.abs(c.lng - vLng) < 0.00015,
            );
            if (match) {
              match.venues.push(venue);
            } else {
              clusters.push({ lat: vLat, lng: vLng, venues: [venue] });
            }
          }
        });

        // 1. Render massive superclusters
        superclusters.forEach((cluster) => {
          const [lng, lat] = cluster.geometry.coordinates;
          const count = cluster.properties.point_count;
          const clusterPin = createBuildingClusterPinElement(count, false); // Reuse style
          const clusterMarker = new mapboxgl.Marker({
            element: clusterPin,
            anchor: "bottom",
          })
            .setLngLat([lng, lat])
            .addTo(map);

          clusterMarker.getElement().addEventListener("click", (e: any) => {
            e.stopPropagation();
            const expansionZoom =
              clusterIndexRef.current.getClusterExpansionZoom(
                cluster.properties.cluster_id,
              );
            map.flyTo({ center: [lng, lat], zoom: expansionZoom });
          });
          markersRef.current.push(clusterMarker);
        });

        clusters.forEach((cluster) => {
          if (cluster.venues.length === 1) {
            const venue = cluster.venues[0];
            const isSelected = venue.id === selectedId;
            const marker = new mapboxgl.Marker({
              element: createPinElement(
                getCategoryColor(venue.category),
                venue.imageUrl,
                isSelected,
              ),
              anchor: "bottom",
            })
              .setLngLat([cluster.lng, cluster.lat])
              .addTo(map);
            marker.getElement().addEventListener("click", (e: any) => {
              e.stopPropagation();
              clearSpiderMarkers();
              openPopup(venue, [cluster.lng, cluster.lat]);
              onVenueClickRef.current?.(venue.id);
            });
            markersRef.current.push(marker);
          } else {
            // Multi-item / building complex cluster!
            const isSelected = cluster.venues.some((v) => v.id === selectedId);
            const clusterPin = createBuildingClusterPinElement(
              cluster.venues.length,
              isSelected,
            );

            const clusterMarker = new mapboxgl.Marker({
              element: clusterPin,
              anchor: "bottom",
            })
              .setLngLat([cluster.lng, cluster.lat])
              .addTo(map);

            clusterMarker.getElement().addEventListener("click", (e: any) => {
              e.stopPropagation();
              clearSpiderMarkers();

              // 1. Spiderfy satellite markers around building location
              const count = cluster.venues.length;
              const radius = 0.00042; // ~45m visual separation
              cluster.venues.forEach((v, idx) => {
                const angle = (idx / count) * 2 * Math.PI - Math.PI / 2;
                const sLng =
                  cluster.lng +
                  (radius * Math.cos(angle)) /
                    Math.cos((cluster.lat * Math.PI) / 180);
                const sLat = cluster.lat + radius * Math.sin(angle);
                const isItemSel = v.id === selectedId;

                const spiderMarker = new mapboxgl.Marker({
                  element: createPinElement(
                    getCategoryColor(v.category),
                    v.imageUrl,
                    isItemSel,
                  ),
                  anchor: "bottom",
                })
                  .setLngLat([sLng, sLat])
                  .addTo(map);

                spiderMarker
                  .getElement()
                  .addEventListener("click", (ev: any) => {
                    ev.stopPropagation();
                    openPopup(v, [sLng, sLat]);
                    onVenueClickRef.current?.(v.id);
                  });

                spiderMarkersRef.current.push(spiderMarker);
              });

              // 2. Open building popup with full list
              openBuildingPopup(cluster);

              // 3. Notify listeners
              onBuildingClickRef.current?.(cluster.venues);
              onVenueClickRef.current?.(cluster.venues[0].id);

              if (map.getZoom() < 15) {
                map.flyTo({
                  center: [cluster.lng, cluster.lat],
                  zoom: 15,
                  essential: true,
                });
              }
            });

            markersRef.current.push(clusterMarker);
          }
        });

        if (fitToContent) {
          const points: [number, number][] = [
            ...withBoundary.flatMap((v) => v.boundary as [number, number][]),
            ...withPin.map(
              (v) => [v.lng as number, v.lat as number] as [number, number],
            ),
          ];
          if (points.length > 0) {
            let minLng = points[0][0];
            let maxLng = points[0][0];
            let minLat = points[0][1];
            let maxLat = points[0][1];
            for (const [pLng, pLat] of points) {
              minLng = Math.min(minLng, pLng);
              maxLng = Math.max(maxLng, pLng);
              minLat = Math.min(minLat, pLat);
              maxLat = Math.max(maxLat, pLat);
            }
            map.fitBounds(
              [
                [minLng, minLat],
                [maxLng, maxLat],
              ],
              { padding: 50, duration: 0, maxZoom: 16 },
            );
          }
        }
      };

      // "Home" radius: a soft ring around the foxer's real detected
      // location, independent of whatever the camera is currently pointed
      // at. Colored on/off depending on whether the visible viewport
      // actually contains that point — see updateHomeColorState.
      const updateHomeColorState = () => {
        if (!map.getLayer(`${HOME_SOURCE_ID}-fill`)) return;
        let isHome = true;
        try {
          const bounds = map.getBounds();
          isHome = bounds ? bounds.contains(homeCoordsRef.current) : true;
        } catch {
          // ignore if map canvas not ready
        }
        const color = isHome ? HOME_COLOR : AWAY_COLOR;
        map.setPaintProperty(`${HOME_SOURCE_ID}-fill`, "fill-color", color);
        map.setPaintProperty(`${HOME_SOURCE_ID}-line`, "line-color", color);
        if (homeMarkerElRef.current) {
          homeMarkerElRef.current.style.background = color;
          homeMarkerElRef.current.style.boxShadow = `0 0 0 3px rgba(0,0,0,0.35)`;
        }
      };

      const renderHomeIndicator = () => {
        if (!map.isStyleLoaded() || !homeReadyRef.current) return;
        const circle = createGeoCircle(homeCoordsRef.current, HOME_RADIUS_KM);

        const homeSource: any = map.getSource(HOME_SOURCE_ID);
        if (homeSource) {
          homeSource.setData(circle);
        } else {
          map.addSource(HOME_SOURCE_ID, { type: "geojson", data: circle });
          map.addLayer({
            id: `${HOME_SOURCE_ID}-fill`,
            type: "fill",
            source: HOME_SOURCE_ID,
            paint: { "fill-color": HOME_COLOR, "fill-opacity": 0.08 },
          });
          map.addLayer({
            id: `${HOME_SOURCE_ID}-line`,
            type: "line",
            source: HOME_SOURCE_ID,
            paint: {
              "line-color": HOME_COLOR,
              "line-width": 1.5,
              "line-dasharray": [2, 2],
            },
          });
        }

        if (!homeMarkerRef.current) {
          const el = document.createElement("div");
          el.title = "Your detected location";
          el.style.cssText =
            "width:14px;height:14px;border-radius:50%;border:2px solid #111317;cursor:default;";
          homeMarkerRef.current = new mapboxgl.Marker({
            element: el,
            anchor: "center",
          })
            .setLngLat(homeCoordsRef.current)
            .addTo(map);
          homeMarkerElRef.current = el;
        } else {
          homeMarkerRef.current.setLngLat(homeCoordsRef.current);
        }

        updateHomeColorState();
      };

      const flyToVenue = (id: string) => {
        const venue = venuesRef.current.find((v) => v.id === id);
        if (!venue) return;

        if (Array.isArray(venue.boundary) && venue.boundary.length >= 3) {
          const ring = venue.boundary;
          let minLng = ring[0][0];
          let maxLng = ring[0][0];
          let minLat = ring[0][1];
          let maxLat = ring[0][1];
          for (const [pLng, pLat] of ring) {
            minLng = Math.min(minLng, pLng);
            maxLng = Math.max(maxLng, pLng);
            minLat = Math.min(minLat, pLat);
            maxLat = Math.max(maxLat, pLat);
          }
          map.fitBounds(
            [
              [minLng, minLat],
              [maxLng, maxLat],
            ],
            { padding: 80, duration: 800, maxZoom: 16 },
            SELECTION_MOVE,
          );
        } else if (venue.lat != null && venue.lng != null) {
          map.flyTo(
            {
              center: [venue.lng, venue.lat],
              zoom: 15,
              duration: 800,
            },
            SELECTION_MOVE,
          );
        }
      };

      // Google-Earth-style 3D view: globe projection + real elevation +
      // extruded buildings + a tilt, all toggled together as one "3D" state
      // rather than exposed as separate knobs.
      const enable3D = () => {
        if (!hasMapboxToken) return;
        try {
          map.setProjection("globe");
        } catch {
          // older style/runtime without globe support — terrain/buildings still apply
        }

        if (!map.getSource(TERRAIN_DEM_SOURCE_ID)) {
          map.addSource(TERRAIN_DEM_SOURCE_ID, {
            type: "raster-dem",
            url: "mapbox://mapbox.mapbox-terrain-dem-v1",
            tileSize: 512,
            maxzoom: 14,
          });
        }
        map.setTerrain({ source: TERRAIN_DEM_SOURCE_ID, exaggeration: 1.4 });

        if (!map.getLayer(SKY_LAYER_ID)) {
          map.addLayer({
            id: SKY_LAYER_ID,
            type: "sky",
            paint: {
              "sky-type": "atmosphere",
              "sky-atmosphere-sun-intensity": 10,
            },
          });
        }

        if (map.getSource("composite") && !map.getLayer(BUILDINGS_LAYER_ID)) {
          try {
            map.addLayer({
              id: BUILDINGS_LAYER_ID,
              source: "composite",
              "source-layer": "building",
              type: "fill-extrusion",
              minzoom: 14,
              paint: {
                "fill-extrusion-color":
                  useMapThemeStore.getState().theme === "light"
                    ? "#CDD1D8"
                    : "#262A31",
                "fill-extrusion-height": ["get", "height"],
                "fill-extrusion-base": ["get", "min_height"],
                "fill-extrusion-opacity": 0.85,
              },
            });
          } catch {
            // style has no vector "building" source-layer to extrude — skip
          }
        }

        map.easeTo({ pitch: 60, duration: 800 });
      };

      const disable3D = () => {
        try {
          map.setProjection("mercator");
        } catch {
          // ignore
        }
        try {
          map.setTerrain(null);
        } catch {
          // ignore
        }
        if (map.getLayer(SKY_LAYER_ID)) map.removeLayer(SKY_LAYER_ID);
        if (map.getLayer(BUILDINGS_LAYER_ID))
          map.removeLayer(BUILDINGS_LAYER_ID);
        map.easeTo({ pitch: 0, bearing: 0, duration: 800 });
      };

      (map as any).__enable3D = enable3D;
      (map as any).__disable3D = disable3D;

      const initialCenter = center ?? DEFAULT_CENTER;
      const initialZoom = zoom;
      const flyToInitial = () => {
        map.flyTo(
          { center: initialCenter, zoom: initialZoom, duration: 800 },
          SELECTION_MOVE,
        );
      };

      // `map.resize()` (window resize, or the container becoming visible)
      // fires `resize` and then `moveend` synchronously, so this flag marks
      // that one `moveend` as a resize rather than a real camera move. It is
      // cleared on the next microtask because mapbox skips that `moveend`
      // when the resize lands mid-move, and the flag mustn't leak onto the
      // user's own move ending later.
      let resizePending = false;
      map.on("resize", () => {
        resizePending = true;
        queueMicrotask(() => {
          resizePending = false;
        });
      });

      const emitBounds = (e?: { fpReason?: string }) => {
        let reason: ViewportChangeReason = "user";
        if (e?.fpReason === "selection") reason = "selection";
        else if (resizePending) reason = "resize";
        resizePending = false;
        try {
          const b = map.getBounds();
          if (b && onViewportChangeRef.current) {
            onViewportChangeRef.current(
              {
                north: b.getNorth(),
                south: b.getSouth(),
                east: b.getEast(),
                west: b.getWest(),
              },
              { reason },
            );
          }
        } catch {
          // ignore if map canvas not ready
        }
      };

      map.on("moveend", emitBounds);
      map.on("moveend", updateHomeColorState);
      map.on("load", () => {
        render();
        renderHomeIndicator();
        emitBounds();
      });
      map.on("style.load", render);
      map.on("style.load", renderHomeIndicator);
      map.on("style.load", () => {
        if (is3DRef.current) enable3D();
      });
      (map as any).__rerender = render;
      (map as any).__flyToVenue = flyToVenue;
      (map as any).__flyToInitial = flyToInitial;
      (map as any).__renderHome = renderHomeIndicator;

      render();
      if (map.isStyleLoaded()) {
        renderHomeIndicator();
        emitBounds();
      }
    },
    [center, fitToContent, zoom],
  );

  useEffect(() => {
    mapRef.current?.__rerender?.();
  }, [venues]);

  useEffect(() => {
    selectedIdRef.current = selectedVenueId;
    mapRef.current?.__rerender?.({ preserveSpiderMarkers: true });
    if (selectedVenueId) {
      everSelectedRef.current = true;
      mapRef.current?.__flyToVenue?.(selectedVenueId);
    } else if (everSelectedRef.current) {
      mapRef.current?.__flyToInitial?.();
    }
  }, [selectedVenueId]);

  useEffect(() => {
    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      spiderMarkersRef.current.forEach((m) => m.remove());
      spiderMarkersRef.current = [];
      homeMarkerRef.current?.remove();
      homeMarkerRef.current = null;
    };
  }, []);

  const handleLocationSearchSelect = useCallback(
    (result: LocationSearchResult) => {
      const map = mapRef.current;
      if (!map) return;
      // Countries fit loosely (a whole country in frame); cities fly in
      // tight, since a country-scale bbox around a single city would leave
      // it a speck on the map.
      const isCountry = result.placeType === "country";
      if (result.bbox) {
        map.fitBounds(
          [
            [result.bbox[0], result.bbox[1]],
            [result.bbox[2], result.bbox[3]],
          ],
          { padding: 60, duration: 1000, maxZoom: isCountry ? 8 : 12 },
        );
      } else {
        map.flyTo({
          center: result.center,
          zoom: isCountry ? 5 : 11,
          duration: 1000,
        });
      }
      onLocationSelectRef.current?.(result);
    },
    [],
  );

  const handleLocationSearchClear = useCallback(() => {
    onLocationClearRef.current?.();
  }, []);

  const handleToggle3D = useCallback(() => {
    setIs3D((prev) => {
      const next = !prev;
      if (next) {
        mapRef.current?.__enable3D?.();
      } else {
        mapRef.current?.__disable3D?.();
      }
      return next;
    });
  }, []);

  return (
    <MapBoxView
      center={center ?? DEFAULT_CENTER}
      zoom={zoom}
      className={className}
      onMapReady={handleMapReady}
      showGeolocate={showGeolocate}
    >
      {showLocationSearch && (
        <div className="absolute top-4 left-4 z-20">
          <LocationSearchControl
            onSelect={handleLocationSearchSelect}
            onClear={handleLocationSearchClear}
          />
        </div>
      )}
      {hasMapboxToken && (
        <button
          type="button"
          onClick={handleToggle3D}
          aria-pressed={is3D}
          aria-label={
            is3D ? "Switch to flat map view" : "Switch to 3D terrain view"
          }
          title={is3D ? "Switch to flat map view" : "Switch to 3D terrain view"}
          // An option, off by default (app#471): labelled so it's found.
          className={`absolute bottom-4 right-4 z-20 h-9 px-3 flex items-center justify-center gap-1.5 rounded-full backdrop-blur-xl border shadow-2xl transition-colors cursor-pointer ${
            is3D
              ? "bg-accent border-accent text-black"
              : "bg-surface/95 border-white/10 text-white/70 hover:text-white hover:border-accent/50"
          }`}
        >
          <Mountain className="w-4 h-4" aria-hidden />
          <span className="text-xs font-bold">3D</span>
        </button>
      )}
    </MapBoxView>
  );
}

function escapeHtml(s: unknown): string {
  if (s == null) return "";
  const str =
    typeof s === "string"
      ? s
      : typeof (s as any)?.url === "string"
        ? (s as any).url
        : typeof (s as any)?.name === "string"
          ? (s as any).name
          : String(s);
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
