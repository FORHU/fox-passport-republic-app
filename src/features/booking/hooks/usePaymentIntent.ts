import { useCallback, useState } from "react";
import { createPaymentIntent } from "@/features/booking/api/bookings";
import {
  paymentFailure,
  type AmountDue,
  type PaymentFailure,
} from "@/features/booking/lib/payment";

/**
 * Starts (or picks up) the payment of a booking. The server decides the
 * amount and currency (api#559); this only passes the booking along and
 * hands back what the server will charge, so checkout shows that rather
 * than its own sum. `onClientSecret` should be a stable setter (a store's
 * or a `useState` one).
 */
export function usePaymentIntent({
  bookingId,
  description,
  onClientSecret,
}: {
  bookingId: string | null | undefined;
  description?: string;
  onClientSecret: (secret: string) => void;
}) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<PaymentFailure | null>(null);
  const [due, setDue] = useState<AmountDue | null>(null);

  const start = useCallback(() => {
    if (!bookingId) return;
    setLoading(true);
    setError(null);
    createPaymentIntent({ bookingId, description })
      .then((intent) => {
        setDue({ amount: intent.amount, currency: intent.currency });
        onClientSecret(intent.clientSecret);
      })
      .catch((err) => setError(paymentFailure(err)))
      .finally(() => setLoading(false));
  }, [bookingId, description, onClientSecret]);

  return { start, loading, error, due };
}
