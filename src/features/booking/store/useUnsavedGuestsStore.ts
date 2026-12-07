import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { onAccountChange } from "@/shared/auth/useAuthStore";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import {
  appendAttendees,
  fetchBookingById,
} from "@/features/booking/api/bookings";
import { guestsNotIn } from "@/features/booking/lib/guests";
import type {
  BookingGuest,
  GuestInput,
} from "@/features/booking/types/booking.types";

/** Guests picked while booking that the server doesn't have yet. */
export interface UnsavedGuests {
  guests: GuestInput[];
  saving: boolean;
  /** Why the last attempt failed; "" for the general message. */
  message: string;
}

interface UnsavedGuestsState {
  /** By booking id. */
  entries: Record<string, UnsavedGuests>;
  /** Saves the guests picked while booking, once the booking exists. */
  save: (bookingId: string, guests: GuestInput[]) => Promise<boolean>;
  /** Tries a failed save again, sending only the guests still missing. */
  retry: (bookingId: string) => Promise<boolean>;
  reset: () => void;
}

/**
 * `POST /bookings/from-template` takes no guests, so the ones picked while
 * booking are sent once the booking exists (as on mobile, mobile#559). They
 * stay here, by booking id, until the server has them, so a failed save can be
 * tried again from the booking later. The booking stands either way.
 */
export const useUnsavedGuestsStore = create<UnsavedGuestsState>()(
  persist(
    (set, get) => {
      const send = async (
        bookingId: string,
        guests: GuestInput[],
        retry: boolean,
      ): Promise<boolean> => {
        set((s) => ({
          entries: {
            ...s.entries,
            [bookingId]: { guests, saving: true, message: "" },
          },
        }));
        try {
          let rest = guests;
          if (retry) {
            // The attempt before may have saved some of them, or all of them
            // with the answer lost on the way.
            const booking = await fetchBookingById(bookingId);
            const saved: BookingGuest[] = Array.isArray(booking?.attendees)
              ? booking.attendees
              : [];
            rest = guestsNotIn(saved, guests);
          }
          if (rest.length > 0) await appendAttendees(bookingId, rest);
          // Signed out meanwhile: the entry is gone and stays gone.
          if (!get().entries[bookingId]) return true;
          set((s) => {
            const entries = { ...s.entries };
            delete entries[bookingId];
            return { entries };
          });
          return true;
        } catch (e) {
          if (!get().entries[bookingId]) return false;
          set((s) => ({
            entries: {
              ...s.entries,
              [bookingId]: {
                guests,
                saving: false,
                message: getApiErrorMessage(e, ""),
              },
            },
          }));
          return false;
        }
      };

      return {
        entries: {},
        save: async (bookingId, guests) => {
          if (guests.length === 0 || get().entries[bookingId]?.saving) {
            return false;
          }
          return send(bookingId, guests, false);
        },
        retry: async (bookingId) => {
          const entry = get().entries[bookingId];
          if (!entry || entry.saving) return false;
          return send(bookingId, entry.guests, true);
        },
        reset: () => set({ entries: {} }),
      };
    },
    {
      name: "foxpassport-unsaved-guests",
      storage: createJSONStorage(() => sessionStorage),
      partialize: (s) => ({ entries: s.entries }),
      // A save cut off by a reload never finished: offer the retry, which
      // first checks what the server already has.
      merge: (persisted, current) => {
        const entries =
          (persisted as Partial<UnsavedGuestsState>)?.entries ?? {};
        return {
          ...current,
          entries: Object.fromEntries(
            Object.entries(entries).map(([id, e]) => [
              id,
              { ...e, saving: false },
            ]),
          ),
        };
      },
    },
  ),
);

// One account's unsaved guests are not the next one's.
onAccountChange(() => useUnsavedGuestsStore.getState().reset());
