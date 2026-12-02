import api from "@/shared/lib/axios";

export async function fetchTemplateAvailability(
  templateId: string,
): Promise<{ bookedDates: string[] }> {
  const resp = await api.get(`/bookings/availability?templateId=${templateId}`);
  return resp.data?.data ?? { bookedDates: [] };
}

export async function fetchServiceAvailability(
  serviceId: string,
  location?: string,
): Promise<{
  bookedDates: string[];
  travelBlockedDates: string[];
  blockedDates: string[];
}> {
  const resp = await api.get("/service/bookings/availability", {
    params: { serviceId, location: location || undefined },
  });
  const data = resp.data?.data;
  return {
    bookedDates: data?.bookedDates ?? [],
    travelBlockedDates: data?.travelBlockedDates ?? [],
    // Days the provider marked themselves unavailable.
    blockedDates: data?.blockedDates ?? [],
  };
}

export async function fetchAssetAvailability(assetId: string): Promise<{
  bookedRanges: { startDate: string; endDate: string; bookedQty: number }[];
  totalQty: number;
}> {
  const resp = await api.get(`/asset/bookings/availability?assetId=${assetId}`);
  return resp.data?.data ?? { bookedRanges: [], totalQty: 0 };
}

/**
 * The days a client can't book this Foxer as a person: booked or marked
 * unavailable, merged (`YYYY-MM-DD`). Used by the Match calendar.
 */
export async function fetchFoxerUnavailableDates(
  foxerId: string,
): Promise<{ dates: string[] }> {
  const resp = await api.get(`/availability/foxers/${foxerId}`);
  return { dates: resp.data?.data?.dates ?? [] };
}
