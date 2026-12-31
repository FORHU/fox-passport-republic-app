"use client";

import { useQuery } from "@tanstack/react-query";
import api from "@/shared/lib/axios";
import { formatCurrency } from "@/shared/lib/currency";
import { AdminMoneySection } from "./AdminMoneySection";

const KINDS = [
  ["processingCost", "Card processing"],
  ["conversionCost", "Currency conversion"],
  ["payoutCost", "Payouts"],
  ["disputeCost", "Chargebacks"],
  ["otherCost", "Other"],
] as const;

type Costs = Record<(typeof KINDS)[number][0] | "total" | "currency", string>;

const PROBLEMS = {
  payment_not_recorded: "Payment at Stripe that we don't have",
  payment_not_at_stripe: "Our payment isn't at Stripe",
  payment_amount_differs: "Payment amounts differ",
  payout_not_at_stripe: "Our payout isn't at Stripe",
  payout_amount_differs: "Payout amounts differ",
};

interface Mismatch {
  problem: keyof typeof PROBLEMS;
  reference: string;
  ours: string | null;
  stripe: string | null;
  at: string;
}

/**
 * What Stripe charged FoxPassport in the last 30 days, by kind (D20), and
 * where its records differ from ours: `GET /admin/stripe-costs` and
 * `GET /admin/stripe-mismatches`.
 */
export default function AdminStripeCosts() {
  const costs = useQuery<Costs[]>({
    queryKey: ["admin", "stripe-costs"],
    queryFn: () =>
      api.get("/admin/stripe-costs").then((res) => res.data.data.costs),
  });
  const mismatches = useQuery<Mismatch[]>({
    queryKey: ["admin", "stripe-mismatches"],
    queryFn: () =>
      api.get("/admin/stripe-mismatches").then((res) => res.data.data),
  });

  return (
    <>
      <AdminMoneySection
        id="stripe-costs"
        title="Stripe costs"
        about="What Stripe charged FoxPassport in the last 30 days, in the currency of our Stripe balance."
        query={costs}
        empty={costs.data?.length === 0 ? "No costs yet." : null}
      >
        <div className="divide-y divide-white/5">
          {costs.data?.map((c) => (
            <dl
              key={c.currency}
              className="px-6 sm:px-8 py-4 grid grid-cols-2 sm:grid-cols-3 gap-4 text-sm"
            >
              {KINDS.map(([kind, label]) => (
                <div key={kind}>
                  <dt className="text-white/60">{label}</dt>
                  <dd className="font-bold text-white">
                    {formatCurrency(Number(c[kind]), c.currency)}
                  </dd>
                </div>
              ))}
              <div>
                <dt className="text-white/60">Total</dt>
                <dd className="font-bold text-white">
                  {formatCurrency(Number(c.total), c.currency)}
                </dd>
              </div>
            </dl>
          ))}
        </div>
      </AdminMoneySection>
      <AdminMoneySection
        id="stripe-mismatches"
        title="Differences with Stripe"
        about="Payments and payouts where our records and Stripe's don't agree. Check each one in Stripe."
        query={mismatches}
        empty={mismatches.data?.length === 0 ? "Everything matches." : null}
      >
        <ul
          tabIndex={0}
          aria-labelledby="stripe-mismatches"
          className="divide-y divide-white/5 max-h-[32rem] overflow-y-auto"
        >
          {mismatches.data?.map((m) => (
            <li
              key={`${m.problem}:${m.reference}`}
              className="px-6 sm:px-8 py-4 text-sm"
            >
              <p className="font-bold text-white">{PROBLEMS[m.problem]}</p>
              <p className="text-white/60 break-words">
                {m.reference} · {new Date(m.at).toLocaleDateString()} · Ours{" "}
                {m.ours ?? "none"} · Stripe {m.stripe ?? "none"}
              </p>
            </li>
          ))}
        </ul>
      </AdminMoneySection>
    </>
  );
}
