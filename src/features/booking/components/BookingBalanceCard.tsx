"use client";

import { useRouter } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import { fetchBookingBalance } from "@/features/booking/api/bookings";
import { useCheckoutStore } from "@/features/booking/store/useCheckoutStore";
import { formatCurrency } from "@/shared/lib/currency";

/**
 * A booking that is paid in part: a payment that didn't cover what was left
 * is kept and the booking stays pending (api#559). Shows what is paid and what
 * is left, from the same numbers the server charges, and a way to pay the rest.
 * Renders nothing for any other booking.
 */
export default function BookingBalanceCard({
  booking,
  isDirectVenueBooking,
}: {
  // The booking as `GET /bookings/:id` returns it (untyped across this feature).
  booking: any;
  isDirectVenueBooking: boolean;
}) {
  const router = useRouter();
  // `user-bookings` prefix: the `bookings` socket topic refreshes it the moment
  // a payment settles, as it does the booking itself.
  const { data: balance } = useQuery({
    queryKey: ["user-bookings", "balance", booking.id],
    queryFn: () => fetchBookingBalance(booking.id),
  });

  if (!balance || balance.remainingBalance <= 0) {
    return null;
  }

  // Both checkouts ask the server what to charge; the booking's total given
  // here is what they compare it with, to say "Left to pay".
  const payTheRest = () => {
    if (isDirectVenueBooking) {
      router.push(
        `/booking/venue/checkout?bookingId=${booking.id}&total=${balance.totalAmount}`,
      );
      return;
    }
    // Event checkout reads the booking from the checkout store.
    const checkout = useCheckoutStore.getState();
    const day = booking.startAt ? String(booking.startAt).slice(0, 10) : null;
    checkout.setConfig({
      venueName: booking.event?.name || "Booking",
      checkInDate: day,
      nights: 1,
      totalAmount: balance.totalAmount,
      guestCount: Number(booking.guestCount) || 1,
    });
    checkout.setDraftIds(booking.eventId ?? booking.id, booking.id);
    router.push("/checkout");
  };

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-8 mt-6 border border-accent/20">
      <h2 className="text-xl font-display font-bold text-white mb-4">
        Payment
      </h2>
      <dl className="space-y-2 text-sm">
        <div className="flex justify-between">
          {balance.paidAmount > 0 && (
            <>
              <dt className="text-text-muted">Paid</dt>
              <dd className="text-white font-medium">
                {formatCurrency(balance.paidAmount, balance.currency)}
              </dd>
            </>
          )}
        </div>
        <div className="flex justify-between items-end">
          <dt className="text-white font-bold font-display">Left to pay</dt>
          <dd className="text-2xl font-display font-bold text-accent">
            {formatCurrency(balance.remainingBalance, balance.currency)}
          </dd>
        </div>
      </dl>
      {balance.payable && (
        <button
          type="button"
          onClick={payTheRest}
          className="mt-6 w-full rounded-2xl bg-accent py-3 px-6 text-black font-bold transition-all active:scale-95"
        >
          {balance.paidAmount > 0 ? "Pay the rest" : "Pay now"}
        </button>
      )}
    </div>
  );
}
