import api from "@/shared/lib/axios";

/** A range of days a Foxer marked themselves unavailable (inclusive). */
export interface BlockedRange {
  id: string;
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
  reason: string | null;
}

/** My blocked ranges, from today on. */
export async function fetchMyUnavailability(): Promise<BlockedRange[]> {
  const resp = await api.get("/availability/me");
  return resp.data?.data?.ranges ?? [];
}

/** Block a day (start = end) or a range. Touching ranges are merged. */
export async function blockMyDays(input: {
  startDate: string;
  endDate: string;
  reason?: string;
}): Promise<BlockedRange> {
  const resp = await api.post("/availability/me", input);
  return resp.data?.data;
}

export async function unblockMyDays(id: string): Promise<void> {
  await api.delete(`/availability/me/${id}`);
}
