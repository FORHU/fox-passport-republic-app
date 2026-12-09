"use client";

import React from "react";
import { Check, LogOut, X } from "lucide-react";
import type {
  IncomingInvestment,
  OwnerAcceptance,
} from "@/shared/api/investments";
import { Money } from "@/shared/components/ui/Money";
import { useConfirm } from "@/shared/components/ui/ConfirmDialog";
import {
  useAcceptInvestment,
  useDeclineInvestment,
  useIncomingInvestments,
  useWithdrawInvestment,
} from "../hooks/useIncomingInvestments";

const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-PH", {
    year: "numeric",
    month: "long",
    day: "numeric",
    timeZone: "Asia/Manila",
  });

const ACCEPTANCE_BADGE: Record<
  OwnerAcceptance,
  { label: string; css: string }
> = {
  pending: {
    label: "Waiting for you",
    css: "bg-yellow-500/20 text-yellow-500 border border-yellow-500/30",
  },
  accepted: {
    label: "Accepted",
    css: "bg-green-500/20 text-green-500 border border-green-500/30",
  },
  not_needed: {
    label: "Pledge",
    css: "bg-white/10 text-white/70 border border-white/20",
  },
};

function IncomingInvestmentCard({
  investment,
}: {
  investment: IncomingInvestment;
}) {
  const { mutate: accept, isPending: accepting } = useAcceptInvestment();
  const { mutate: decline, isPending: declining } = useDeclineInvestment();
  const { mutate: withdraw, isPending: withdrawing } = useWithdrawInvestment();
  const { confirm, dialog } = useConfirm();
  const busy = accepting || declining || withdrawing;
  const badge = ACCEPTANCE_BADGE[investment.ownerAcceptance];
  const target =
    investment.targetVenue?.name ?? investment.targetEvent?.name ?? "";
  // Only a revenue share needs the owner; a plain pledge can still be declined.
  const canAccept = investment.ownerAcceptance === "pending";
  const canDecline = investment.ownerAcceptance !== "accepted";
  // An accepted share can be withdrawn once; the API enforces every rule.
  const endsAt = investment.shareEndsAt ?? null;
  const canWithdraw =
    investment.ownerAcceptance === "accepted" && !investment.withdrawnAt;

  const confirmWithdraw = async () => {
    const ok = await confirm({
      title: "Withdraw this revenue share?",
      description: `${investment.partner?.name ?? "The investor"} keeps ${investment.revenueSharePercent}% of your payouts for ${target} for 30 more days, for bookings paid before then. After that it stops. You can't undo this.`,
      confirmLabel: "Withdraw",
      tone: "danger",
    });
    if (ok) withdraw(investment.id);
  };

  return (
    <div className="bg-surface border border-white/5 rounded-2xl p-5 hover:border-white/10 transition-colors duration-200">
      {dialog}
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-white font-bold text-lg">{investment.title}</h3>
            <span
              className={`px-2.5 py-1 text-xs font-semibold uppercase tracking-wider rounded-md ${badge.css}`}
            >
              {badge.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/60">
            <p>
              <span className="font-medium text-white/40">From:</span>{" "}
              {investment.partner?.name ?? "An investor"}
            </p>
            <p>
              <span className="font-medium text-white/40">For:</span> {target}
            </p>
            {Number(investment.monetaryValue) > 0 && (
              <p>
                <span className="font-medium text-white/40">Value:</span>{" "}
                <span className="text-accent">
                  <Money amount={Number(investment.monetaryValue)} />
                </span>
              </p>
            )}
            {(investment.revenueSharePercent ?? 0) > 0 && (
              <p>
                <span className="font-medium text-white/40">
                  Revenue share:
                </span>{" "}
                <span className="text-accent font-semibold">
                  {investment.revenueSharePercent}%
                </span>
              </p>
            )}
          </div>

          <div className="text-white/80 text-sm leading-relaxed line-clamp-3">
            {investment.description}
          </div>

          {endsAt && (
            <p className="text-xs text-yellow-500/90">
              Withdrawn. The share ends on {formatDate(endsAt)}; bookings paid
              before then still pay it.
            </p>
          )}

          {canAccept && (
            <p className="text-xs text-white/50">
              Accepting gives this investor {investment.revenueSharePercent}% of
              your payouts for {target}, from the next paid booking. Nothing is
              taken until you accept.
            </p>
          )}
        </div>

        {(canAccept || canDecline || canWithdraw) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {canAccept && (
              <button
                type="button"
                onClick={() => accept(investment.id)}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-green-500/20 hover:bg-green-500/30 text-green-400 text-sm font-medium transition disabled:opacity-50"
              >
                <Check className="w-4 h-4" />
                Accept
              </button>
            )}
            {canDecline && (
              <button
                type="button"
                onClick={() => decline(investment.id)}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 text-sm font-medium transition disabled:opacity-50"
              >
                <X className="w-4 h-4" />
                Decline
              </button>
            )}
            {canWithdraw && (
              <button
                type="button"
                onClick={confirmWithdraw}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-red-500/20 hover:bg-red-500/30 text-red-400 text-sm font-medium transition disabled:opacity-50"
              >
                <LogOut className="w-4 h-4" />
                Withdraw
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/** Investments aimed at the viewer's Venues and Events, to accept or decline. */
export function IncomingInvestmentList() {
  const { data: investments = [], isLoading } = useIncomingInvestments();

  if (isLoading) {
    return (
      <div className="space-y-4">
        {[1, 2].map((i) => (
          <div
            key={i}
            className="animate-pulse bg-white/5 border border-white/10 rounded-2xl h-40"
          />
        ))}
      </div>
    );
  }

  if (investments.length === 0) {
    return (
      <div className="py-12 flex flex-col items-center justify-center text-center border border-dashed border-white/10 rounded-2xl bg-white/5">
        <p className="text-white/50">
          No investments are aimed at your venues or events.
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {investments.map((investment) => (
        <IncomingInvestmentCard key={investment.id} investment={investment} />
      ))}
    </div>
  );
}
