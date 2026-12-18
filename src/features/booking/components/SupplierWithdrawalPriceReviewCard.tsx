"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  acceptSupplierWithdrawalPriceReview,
  fetchSupplierWithdrawalPriceReview,
} from "@/features/booking/api/bookings";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { formatCurrency } from "@/shared/lib/currency";

export default function SupplierWithdrawalPriceReviewCard({
  bookingId,
}: {
  bookingId: string;
}) {
  const queryClient = useQueryClient();
  const queryKey = [
    "user-bookings",
    "supplier-withdrawal-price-review",
    bookingId,
  ];
  const { data: review } = useQuery({
    queryKey,
    queryFn: () => fetchSupplierWithdrawalPriceReview(bookingId),
    refetchInterval: 15_000,
  });
  const accept = useMutation({
    mutationFn: () => acceptSupplierWithdrawalPriceReview(bookingId),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey }),
        queryClient.invalidateQueries({
          queryKey: ["user-bookings", "detail", bookingId],
        }),
        queryClient.invalidateQueries({
          queryKey: ["user-bookings", "balance", bookingId],
        }),
      ]);
    },
  });

  if (!review) return null;

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-8 mt-6 border border-yellow-400/30">
      <h2 className="text-xl font-display font-bold text-white mb-3">
        Review your updated booking price
      </h2>
      <InlineAlert tone="warning">
        {review.revisedTotal == null
          ? `${review.itemName} is no longer available. Payment is paused while we check the revised price.`
          : `${review.itemName} is no longer available. The package will continue without it. Review the revised total before paying.`}
      </InlineAlert>
      {review.revisedTotal != null && (
        <div className="mt-4 flex items-end justify-between gap-4">
          <span className="text-text-muted">Updated total</span>
          <strong className="text-2xl text-accent">
            {formatCurrency(review.revisedTotal, review.currency)}
          </strong>
        </div>
      )}
      {accept.error && (
        <p role="alert" className="mt-3 text-sm text-red-300">
          {accept.error instanceof Error
            ? accept.error.message
            : "We couldn't update this booking. Try again."}
        </p>
      )}
      {review.revisedTotal != null && (
        <button
          type="button"
          disabled={accept.isPending}
          onClick={() => accept.mutate()}
          className="mt-5 w-full rounded-2xl bg-accent py-3 px-6 text-black font-bold disabled:opacity-50"
        >
          {accept.isPending ? "Updating booking…" : "Accept updated price"}
        </button>
      )}
    </div>
  );
}
