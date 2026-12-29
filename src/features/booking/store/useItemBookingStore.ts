import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { onAccountChange } from "@/shared/auth/useAuthStore";
import type { ServiceSession } from "@/features/booking/lib/serviceSessions";

export type ItemBookingType = "service" | "asset";

interface ItemBookingState {
  itemType: ItemBookingType | null;
  itemId: string | null;
  itemName: string;
  itemImage: string | null;
  providerName: string;
  billingRate: string;
  pricePerUnit: number;
  totalAmount: number;
  /** What the server charges, and in which currency, once it has said so. */
  charged: { amount: number; currency: string } | null;
  bookingId: string | null;
  clientSecret: string | null;
  scheduledDate: string | null;
  /** A service's separate sessions, when it has more than one (api#857). */
  sessions: ServiceSession[] | null;
  location: string | null;

  setBookingDetails: (details: {
    itemType: ItemBookingType;
    itemId: string;
    itemName: string;
    itemImage?: string | null;
    providerName: string;
    billingRate: string;
    pricePerUnit: number;
    totalAmount: number;
    scheduledDate?: string;
    sessions?: ServiceSession[] | null;
    location?: string;
  }) => void;
  setBookingId: (id: string) => void;
  setClientSecret: (secret: string) => void;
  reset: () => void;
}

export const useItemBookingStore = create<ItemBookingState>()(
  persist(
    (set) => ({
      itemType: null,
      itemId: null,
      itemName: "",
      itemImage: null,
      providerName: "",
      billingRate: "",
      pricePerUnit: 0,
      totalAmount: 0,
      charged: null,
      bookingId: null,
      clientSecret: null,
      scheduledDate: null,
      sessions: null,
      location: null,

      setBookingDetails: (details) =>
        set({
          itemType: details.itemType,
          itemId: details.itemId,
          itemName: details.itemName,
          itemImage: details.itemImage ?? null,
          providerName: details.providerName,
          billingRate: details.billingRate,
          pricePerUnit: details.pricePerUnit,
          totalAmount: details.totalAmount,
          charged: null,
          scheduledDate: details.scheduledDate ?? null,
          sessions: details.sessions ?? null,
          location: details.location ?? null,
          bookingId: null,
          clientSecret: null,
        }),

      setBookingId: (id) => set({ bookingId: id }),
      setClientSecret: (secret) => set({ clientSecret: secret }),

      reset: () =>
        set({
          itemType: null,
          itemId: null,
          itemName: "",
          itemImage: null,
          providerName: "",
          billingRate: "",
          pricePerUnit: 0,
          totalAmount: 0,
          charged: null,
          bookingId: null,
          clientSecret: null,
          scheduledDate: null,
          sessions: null,
          location: null,
        }),
    }),
    {
      name: "foxpassport-item-booking",
      storage: createJSONStorage(() => sessionStorage),
    },
  ),
);

// One account's booking in progress is not the next one's.
onAccountChange(() => useItemBookingStore.getState().reset());
