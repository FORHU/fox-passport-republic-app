import { fetchNearestPlace } from "@/shared/api/geo";

/** Where the viewer is, for ordering videos by place (api#646). */
export interface ViewerPlace {
  country: string;
  province?: string;
  city: string;
}

const DENIED = "Allow location access to see videos near you.";
const UNKNOWN = "Couldn't work out where you are.";

/**
 * Asks the browser for the viewer's position. Only call this after the viewer
 * has chosen something that needs it: it opens the permission prompt.
 */
export async function findViewerPlace(): Promise<ViewerPlace> {
  const position = await new Promise<GeolocationPosition>((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Your browser can't share its location."));
      return;
    }
    navigator.geolocation.getCurrentPosition(
      resolve,
      () => reject(new Error(DENIED)),
      // The city is enough, so no need for a precise fix.
      { enableHighAccuracy: false, timeout: 10_000, maximumAge: 5 * 60_000 },
    );
  });
  const place = await fetchNearestPlace(
    position.coords.latitude,
    position.coords.longitude,
  ).catch(() => null);
  if (!place) throw new Error(UNKNOWN);
  return {
    country: place.countryCode,
    province: place.stateName ?? undefined,
    city: place.city,
  };
}
