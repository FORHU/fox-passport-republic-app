import api from "@/shared/lib/axios";

export type ItemType = "asset" | "service";

/** A gear rental or service booking, as My Bookings lists it. */
export interface ItemBooking {
  id: string;
  type: ItemType;
  name: string;
  startAt: string;
  endAt: string | null;
  status: string;
  paid: boolean;
}

/** Statuses of money that came in, whatever happened to it afterwards. */
const PAID = new Set(["paid", "refunded", "partially_refunded"]);

const toItem = (type: ItemType, b: any): ItemBooking => ({
  id: b.id,
  type,
  name:
    (type === "asset" ? b.asset?.name : b.service?.name) ??
    (type === "asset" ? "Gear rental" : "Service booking"),
  startAt: type === "asset" ? b.startDate : b.scheduledDate,
  endAt: b.endDate ?? null,
  status: b.status,
  paid: PAID.has(b.paymentStatus),
});

/** The gear and services this person booked. `userId` keeps out the bookings on their own listings. */
export async function fetchMyItemBookings(
  userId: string,
): Promise<ItemBooking[]> {
  const list = (type: ItemType) =>
    api
      .get(`/${type}/bookings`, { params: { userId } })
      .then((res) =>
        ((res.data?.data ?? []) as any[]).map((b) => toItem(type, b)),
      );
  return (await Promise.all([list("asset"), list("service")])).flat();
}
