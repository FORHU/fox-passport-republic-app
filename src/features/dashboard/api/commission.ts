import api from "@/shared/lib/axios";

/** A booked event whose price stays as its customer saw it. */
export interface EventKeepingRate {
  id: string;
  name: string;
  commissionPct: number | null;
}

export async function fetchCommission(): Promise<number> {
  const resp = await api.get("/profile/commission");
  return Number(resp.data.data.commissionPct);
}

export async function saveCommission(commissionPct: number): Promise<{
  commissionPct: number;
  eventsKeepingTheirRate: EventKeepingRate[];
}> {
  const resp = await api.put("/profile/commission", { commissionPct });
  return resp.data.data;
}
