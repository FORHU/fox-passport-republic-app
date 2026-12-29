"use client";

import React, {
  useEffect,
  useRef,
  useState,
  useCallback, useId,
} from "react";
import type mapboxgl from "mapbox-gl";
import {
  getEffectiveMapboxToken,
  getMapStyle,
  MapThemeControl,
  setupMapboxFallback,
} from "@/shared/lib/mapbox";
import { useUserLocation } from "@/shared/hooks/useUserLocation";
import { mapboxGeocode } from "@/shared/lib/geocoding";
import "mapbox-gl/dist/mapbox-gl.css";

interface LocationData {
  lat: number;
  lng: number;
  address: string;
  city: string;
  state: string;
  country: string;
  deliveryRadiusKm: number;
}

export interface GeocodeFeature {
  id: string;
  place_name: string;
  center: [number, number];
  context?: Array<{ id: string; text: string }>;
  place_type?: string[];
  text?: string;
}

interface InvestmentLocationPickerProps {
  value: LocationData;
  onChange: (val: LocationData) => void;
  isPhysical: boolean;
}

export default function InvestmentLocationPicker({
  value,
  onChange,
  isPhysical,
}: InvestmentLocationPickerProps) {
  const fieldId = useId();
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<mapboxgl.Map | null>(null);
  const markerRef = useRef<mapboxgl.Marker | null>(null);
  const isMountedRef = useRef<boolean>(true);
  const searchAbortRef = useRef<AbortController | null>(null);
  const geocodeAbortRef = useRef<AbortController | null>(null);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const {
    coords: detectedCoords,
    country: detectedCountry,
    countryCode,
    city: detectedCity,
    isDetected,
    locateMe,
    isLoading: isLocationLoading,
  } = useUserLocation();

  const [searchQuery, setSearchQuery] = useState("");
  const [suggestions, setSuggestions] = useState<GeocodeFeature[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  useEffect(() => {
    isMountedRef.current = true;
    return () => {
      isMountedRef.current = false;
      if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
      searchAbortRef.current?.abort();
      geocodeAbortRef.current?.abort();
    };
  }, []);

  // The latest value and onChange, so async work (a reverse geocode, the map
  // loading, Center on Me) builds on what the form holds *now*, not on the
  // copy from the render that started it, which would undo newer edits.
  const valueRef = useRef(value);
  const onChangeRef = useRef(onChange);
  useEffect(() => {
    valueRef.current = value;
    onChangeRef.current = onChange;
  }, [value, onChange]);
  const emit = useCallback((next: LocationData) => {
    valueRef.current = next;
    onChangeRef.current(next);
  }, []);

  // The pin always shows the coordinates that will be saved (BUG-27).
  useEffect(() => {
    markerRef.current?.setLngLat([value.lng, value.lat]);
  }, [value.lat, value.lng]);

  // Sync initial detected position if current value is default/empty
  const hasSyncedDetectedRef = useRef(false);
  useEffect(() => {
    const current = valueRef.current;
    if (
      !hasSyncedDetectedRef.current &&
      isDetected &&
      current.lat === 14.5995 &&
      current.lng === 120.9842
    ) {
      hasSyncedDetectedRef.current = true;
      emit({
        ...current,
        lat: detectedCoords[1],
        lng: detectedCoords[0],
        city: detectedCity || current.city,
        country: detectedCountry || current.country,
      });
      mapRef.current?.flyTo({
        center: detectedCoords,
        zoom: 12,
        essential: true,
      });
    }
  }, [isDetected, detectedCoords, detectedCountry, detectedCity, emit]);

  // Save a pin coordinate at once, then fill in its address if the reverse
  // geocode succeeds. A missing token or a failed lookup still saves where
  // the pin is: the address fields just keep what they had.
  const reverseGeocodePin = useCallback(
    async (lng: number, lat: number) => {
      emit({ ...valueRef.current, lat, lng });

      const token = getEffectiveMapboxToken();
      if (!token) return;

      geocodeAbortRef.current?.abort();
      const controller = new AbortController();
      geocodeAbortRef.current = controller;

      try {
        const features = await mapboxGeocode([lng, lat], {
          signal: controller.signal,
        });

        if (!isMountedRef.current || geocodeAbortRef.current !== controller)
          return;

        let streetAddress = "";
        let city = "";
        let state = "";
        let country = "";

        if (features.length > 0) {
          streetAddress = features[0].place_name;
          for (const feat of features) {
            if (feat.place_type.includes("country")) {
              country = feat.text;
            } else if (feat.place_type.includes("region")) {
              state = feat.text;
            } else if (feat.place_type.includes("place")) {
              city = feat.text;
            }
          }
        }

        const current = valueRef.current;
        emit({
          ...current,
          lat,
          lng,
          address: streetAddress || current.address,
          city: city || current.city,
          state: state || current.state,
          country: country || current.country,
        });
      } catch (err: unknown) {
        if ((err as Error)?.name === "AbortError") return;
        console.error("Failed to reverse geocode pin:", err);
      }
    },
    [emit],
  );

  // Center on Me: `locateMe` reports back through `detectedCoords` once it
  // finishes, so move the pin and save the spot then, not before (the old
  // handler flew to the previous position and never saved it).
  const pendingLocateRef = useRef(false);
  const handleCenterOnMe = () => {
    // No geolocation: `locateMe` changes nothing, so nothing would ever report
    // back. Use the position already detected (profile country or default).
    if (typeof navigator === "undefined" || !("geolocation" in navigator)) {
      const [lng, lat] = detectedCoords;
      mapRef.current?.flyTo({ center: [lng, lat], zoom: 13, essential: true });
      reverseGeocodePin(lng, lat);
      return;
    }
    pendingLocateRef.current = true;
    locateMe();
  };
  useEffect(() => {
    if (!pendingLocateRef.current || isLocationLoading) return;
    pendingLocateRef.current = false;
    const [lng, lat] = detectedCoords;
    mapRef.current?.flyTo({ center: [lng, lat], zoom: 13, essential: true });
    reverseGeocodePin(lng, lat);
  }, [isLocationLoading, detectedCoords, reverseGeocodePin]);

  // Address search with country scoping and debounced AbortController
  const handleSearch = (query: string) => {
    setSearchQuery(query);

    if (debounceTimerRef.current) {
      clearTimeout(debounceTimerRef.current);
    }
    searchAbortRef.current?.abort();

    const token = getEffectiveMapboxToken();
    if (!query || query.trim().length < 3 || !token) {
      setSuggestions([]);
      setIsSearching(false);
      return;
    }

    setIsSearching(true);
    debounceTimerRef.current = setTimeout(async () => {
      const controller = new AbortController();
      searchAbortRef.current = controller;

      try {
        const features = await mapboxGeocode(query.trim(), {
          country: countryCode || undefined,
          proximity:
            value.lng != null && value.lat != null
              ? [value.lng, value.lat]
              : undefined,
          limit: 5,
          signal: controller.signal,
        });

        if (isMountedRef.current && searchAbortRef.current === controller) {
          setSuggestions(features);
        }
      } catch (err: unknown) {
        if ((err as Error)?.name === "AbortError") return;
        console.error("Search error:", err);
      } finally {
        if (isMountedRef.current && searchAbortRef.current === controller) {
          setIsSearching(false);
        }
      }
    }, 300);
  };

  const handleSelectSuggestion = (feature: GeocodeFeature) => {
    const [lng, lat] = feature.center;
    setSearchQuery(feature.place_name);
    setSuggestions([]);

    let city = "";
    let state = "";
    let country = "";
    if (feature.context) {
      for (const ctx of feature.context) {
        if (ctx.id.startsWith("country")) country = ctx.text;
        if (ctx.id.startsWith("region")) state = ctx.text;
        if (ctx.id.startsWith("place")) city = ctx.text;
      }
    }

    const current = valueRef.current;
    emit({
      ...current,
      lat,
      lng,
      address: feature.place_name,
      city: city || current.city,
      state: state || current.state,
      country: country || current.country,
    });

    mapRef.current?.flyTo({ center: [lng, lat], zoom: 14, essential: true });
  };

  const fallbackCenterRef = useRef<[number, number]>(detectedCoords);
  const reverseGeocodePinRef = useRef(reverseGeocodePin);
  useEffect(() => {
    reverseGeocodePinRef.current = reverseGeocodePin;
  }, [reverseGeocodePin]);

  // Mount Mapbox Map
  useEffect(() => {
    if (!containerRef.current) return;
    let alive = true;

    import("mapbox-gl").then(({ default: mapboxgl }) => {
      if (!alive || !containerRef.current) return;

      mapboxgl.accessToken = getEffectiveMapboxToken();

      // The map loads asynchronously: by now auto-detect or a search may
      // have moved the saved spot, so start at the form's current value.
      const { lat, lng } = valueRef.current;
      const initialCenter: [number, number] =
        lng != null && lat != null ? [lng, lat] : fallbackCenterRef.current;

      const map = new mapboxgl.Map({
        container: containerRef.current,
        style: getMapStyle() as string | mapboxgl.Style,
        center: initialCenter,
        zoom: 12,
        attributionControl: false,
      });
      mapRef.current = map;
      setupMapboxFallback(map);

      // Add navigation and geolocate controls
      map.addControl(
        new mapboxgl.NavigationControl({ showCompass: false }),
        "top-right",
      );
      map.addControl(new MapThemeControl(), "top-right");
      const geolocate = new mapboxgl.GeolocateControl({
        positionOptions: { enableHighAccuracy: true },
        trackUserLocation: false,
        showUserLocation: true,
      });
      map.addControl(geolocate, "top-right");

      // Custom draggable gold pin for partner depot
      const pinEl = document.createElement("div");
      pinEl.className =
        "w-8 h-8 rounded-full bg-accent border-2 border-white flex items-center justify-center text-black cursor-grab active:cursor-grabbing";
      pinEl.innerHTML = `<span class="material-symbols-outlined text-[18px]">inventory_2</span>`;

      const marker = new mapboxgl.Marker({
        element: pinEl,
        draggable: true,
        anchor: "center",
      })
        .setLngLat(initialCenter)
        .addTo(map);

      markerRef.current = marker;

      marker.on("dragend", () => {
        const lngLat = marker.getLngLat();
        reverseGeocodePinRef.current(lngLat.lng, lngLat.lat);
      });

      map.on("click", (e) => {
        marker.setLngLat(e.lngLat);
        reverseGeocodePinRef.current(e.lngLat.lng, e.lngLat.lat);
      });
    });

    return () => {
      alive = false;
      if (markerRef.current) {
        markerRef.current.remove();
        markerRef.current = null;
      }
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  return (
    <div className="space-y-4">
      {/* Detected Country Pill Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-3 rounded-2xl bg-zinc-900/80 border border-zinc-800 text-xs">
        <div className="flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-lime-400 animate-pulse" />
          <span className="text-zinc-400">Detected Territory:</span>
          <span className="font-bold text-white uppercase tracking-wider">
            {detectedCountry} ({countryCode})
          </span>
          {detectedCity && (
            <span className="text-zinc-400 font-medium">• {detectedCity}</span>
          )}
        </div>

        <button
          type="button"
          disabled={isLocationLoading}
          onClick={handleCenterOnMe}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-zinc-800 hover:bg-zinc-700 text-white font-semibold transition-colors cursor-pointer disabled:opacity-60"
        >
          <span
            className={`material-symbols-outlined text-[14px] ${
              isLocationLoading ? "animate-spin" : ""
            }`}
          >
            {isLocationLoading ? "progress_activity" : "my_location"}
          </span>
          {isLocationLoading ? "Locating..." : "Center on Me"}
        </button>
      </div>

      {/* Address Search Bar Scoped to Country */}
      <div className="relative">
        <div className="relative flex items-center">
          <span className="material-symbols-outlined absolute left-3.5 text-zinc-400 text-[18px]">
            search
          </span>
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => handleSearch(e.target.value)}
            placeholder={`Search address or depot area in ${detectedCountry}...`}
            className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-zinc-950 border border-zinc-800 text-sm text-white placeholder:text-zinc-500 focus:outline-none focus:border-amber-400 transition-colors"
          />
          {isSearching && (
            <div className="absolute right-3.5 w-4 h-4 rounded-full border-2 border-amber-400 border-t-transparent animate-spin" />
          )}
        </div>

        {/* Autocomplete Dropdown */}
        {suggestions.length > 0 && (
          <div className="absolute top-full left-0 right-0 z-50 mt-1 bg-zinc-900 border border-zinc-800 rounded-xl overflow-hidden shadow-2xl">
            {suggestions.map((feat) => (
              <button
                key={feat.id}
                type="button"
                onClick={() => handleSelectSuggestion(feat)}
                className="w-full text-left px-4 py-2.5 text-xs text-zinc-300 hover:bg-zinc-800 hover:text-white flex items-center gap-2 border-b border-zinc-800/50 last:border-none transition-colors"
              >
                <span className="material-symbols-outlined text-[16px] text-amber-400">
                  location_on
                </span>
                <span className="truncate">{feat.place_name}</span>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Mapbox Canvas */}
      <div className="relative rounded-2xl overflow-hidden border border-zinc-800 shadow-xl h-72 w-full bg-zinc-950">
        <div ref={containerRef} className="w-full h-full" />

        {/* Overlay Instructions Badge */}
        <div className="absolute bottom-3 left-3 bg-zinc-950/90 backdrop-blur-md border border-zinc-800/80 px-3 py-1.5 rounded-xl text-[11px] text-zinc-300 flex items-center gap-1.5 pointer-events-none shadow-md">
          <span className="material-symbols-outlined text-[14px] text-amber-400">
            touch_app
          </span>
          Drag the gold pin to your exact warehouse/depot location
        </div>
      </div>

      {/* Resolved Location Inputs */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
        <div>
          <label htmlFor={`${fieldId}-street-address-depot`} className="text-zinc-400 font-semibold mb-1 block">
            Street Address / Depot Name
          </label>
          <input id={`${fieldId}-street-address-depot`}
            type="text"
            value={value.address}
            onChange={(e) => onChange({ ...value, address: e.target.value })}
            placeholder="e.g. Unit 4B, Logistics Park"
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label htmlFor={`${fieldId}-city-municipality`} className="text-zinc-400 font-semibold mb-1 block">
            City / Municipality
          </label>
          <input id={`${fieldId}-city-municipality`}
            type="text"
            value={value.city}
            onChange={(e) => onChange({ ...value, city: e.target.value })}
            placeholder="e.g. Makati"
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-amber-400"
          />
        </div>

        <div>
          <label htmlFor={`${fieldId}-country`} className="text-zinc-400 font-semibold mb-1 block">
            Country
          </label>
          <input id={`${fieldId}-country`}
            type="text"
            value={value.country}
            onChange={(e) => onChange({ ...value, country: e.target.value })}
            placeholder="e.g. Philippines"
            className="w-full px-3 py-2 rounded-xl bg-zinc-950 border border-zinc-800 text-white focus:outline-none focus:border-amber-400"
          />
        </div>
      </div>
      <p className="text-[11px] text-zinc-500 -mt-2">
        Typing here only changes the address label. The pin sets the saved
        location: search above or drag the pin to move it.
      </p>

      {/* Delivery Coverage Radius Slider (for Physical Inventory) */}
      {isPhysical && (
        <div className="p-4 rounded-2xl bg-zinc-950 border border-zinc-800/80 space-y-2">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-white flex items-center gap-1.5">
              <span className="material-symbols-outlined text-[16px] text-amber-400">
                radar
              </span>
              Dispatch & Delivery Coverage Radius
            </span>
            <span className="font-bold text-amber-400">
              {value.deliveryRadiusKm} km coverage
            </span>
          </div>
          <input
            type="range"
            min="5"
            max="100"
            step="5"
            value={value.deliveryRadiusKm}
            onChange={(e) =>
              onChange({ ...value, deliveryRadiusKm: Number(e.target.value) })
            }
            className="w-full accent-amber-400 cursor-pointer"
          />
          <p className="text-[11px] text-zinc-500">
            Partner venues and Event Foxers located within{" "}
            {value.deliveryRadiusKm} km of this warehouse will see these
            supplies as available for dispatch.
          </p>
        </div>
      )}
    </div>
  );
}
