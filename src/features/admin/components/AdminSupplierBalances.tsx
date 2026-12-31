"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import api from "@/shared/lib/axios";
import { formatCurrency } from "@/shared/lib/currency";
import { AdminListPager } from "./AdminListPager";
import { AdminMoneySection } from "./AdminMoneySection";

interface Balance {
  supplier: { id: string; name: string | null };
  currency: string;
  owed: string;
  pending: string;
  payouts: {
    payoutId: string;
    paid: string;
    returned: string;
    owed: string;
    pending: string;
    notes: string[];
  }[];
}

interface Balances {
  data: Balance[];
  pagination: { page: number; totalPages: number };
}

/**
 * Refunded money that people who were already paid still hold (D21):
 * `GET /admin/supplier-balances`. It only shows it; an admin settles it in
 * Stripe.
 */
export default function AdminSupplierBalances() {
  const [page, setPage] = useState(1);
  const query = useQuery<Balances>({
    queryKey: ["admin", "supplier-balances", page],
    queryFn: () =>
      api
        .get("/admin/supplier-balances", { params: { page, limit: 20 } })
        .then((res) => res.data),
    placeholderData: keepPreviousData,
  });
  const { data } = query;

  return (
    <AdminMoneySection
      id="supplier-balances"
      title="Refunds not returned"
      about="Money from refunded bookings that a Supplier was already paid and Stripe couldn't take back. Nothing is taken from their later payouts."
      query={query}
      empty={data?.data.length === 0 ? "Nothing is owed." : null}
    >
      <ul className="divide-y divide-white/5">
        {data?.data.map((b) => (
          <li
            key={`${b.supplier.id}:${b.currency}`}
            className="px-6 sm:px-8 py-4 text-sm space-y-2"
          >
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="font-bold text-white">
                {b.supplier.name ?? "No name"}
              </p>
              <p className="text-white/60">
                {Number(b.owed) > 0 && (
                  <span className="font-bold text-red-300">
                    Owes {formatCurrency(Number(b.owed), b.currency)}
                  </span>
                )}
                {Number(b.owed) > 0 && Number(b.pending) > 0 && " · "}
                {Number(b.pending) > 0 &&
                  `${formatCurrency(Number(b.pending), b.currency)} still being taken back`}
              </p>
            </div>
            <ul className="space-y-1 text-white/60">
              {b.payouts.map((p) => (
                <li key={p.payoutId}>
                  Paid {formatCurrency(Number(p.paid), b.currency)}, returned{" "}
                  {formatCurrency(Number(p.returned), b.currency)}
                  {p.notes.map((note, i) => (
                    <span key={i} className="block break-words text-xs">
                      {note}
                    </span>
                  ))}
                </li>
              ))}
            </ul>
          </li>
        ))}
      </ul>
      {data && (
        <AdminListPager
          page={data.pagination.page}
          totalPages={data.pagination.totalPages}
          busy={query.isFetching}
          label="balances"
          onPage={setPage}
        />
      )}
    </AdminMoneySection>
  );
}
