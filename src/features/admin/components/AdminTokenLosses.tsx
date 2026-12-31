"use client";

import { useState } from "react";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import api from "@/shared/lib/axios";
import { formatCurrency } from "@/shared/lib/currency";
import { AdminListPager } from "./AdminListPager";

interface Loss {
  id: string;
  userName: string | null;
  kind: "token_pack" | "voice_package" | null;
  units: number;
  amount: string;
  currency: string;
  createdAt: string;
}

interface Losses {
  data: { entries: Loss[]; total: string; currency: string };
  pagination: { page: number; totalPages: number };
}

const unitName = (kind: Loss["kind"], count: number) => {
  const name =
    kind === "voice_package"
      ? "voice message"
      : kind === "token_pack"
        ? "Token"
        : "unit";
  return `${count} ${name}${count === 1 ? "" : "s"}`;
};

/**
 * What FoxPassport lost on Tokens and voice messages that were spent before
 * their payment was refunded or disputed: `GET /admin/wallet-losses`. A loss
 * that was undone (a chargeback won) is a line of its own.
 */
export default function AdminTokenLosses() {
  const [page, setPage] = useState(1);
  const { data, isPending, isFetching, isError, refetch } = useQuery<Losses>({
    queryKey: ["admin", "token-losses", page],
    queryFn: () =>
      api
        .get("/admin/wallet-losses", { params: { page, limit: 20 } })
        .then((res) => res.data),
    placeholderData: keepPreviousData,
  });

  return (
    <section
      aria-labelledby="token-losses"
      className="glass-card rounded-[2rem] border border-white/5 overflow-hidden"
    >
      <div className="px-6 sm:px-8 py-6 border-b border-white/5 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2
            id="token-losses"
            className="text-xl font-display font-bold text-white"
          >
            Token losses
          </h2>
          <p className="text-sm text-white/60 mt-1">
            Tokens and voice messages spent before their payment was refunded or
            disputed. FoxPassport bears these.
          </p>
        </div>
        {data && (
          <p className="text-sm text-white/60">
            Total{" "}
            <span className="text-lg font-bold text-white">
              {formatCurrency(Number(data.data.total), data.data.currency)}
            </span>
          </p>
        )}
      </div>
      {isPending ? (
        <p role="status" className="py-12 text-center text-white/60 text-sm">
          Loading...
        </p>
      ) : isError ? (
        <div className="py-12 px-6 text-center text-sm space-y-3">
          <p role="alert" className="text-red-300">
            Could not load the losses.
          </p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="px-4 py-2 rounded-lg bg-white/10 text-white text-xs font-bold hover:bg-white/15"
          >
            Try again
          </button>
        </div>
      ) : data.data.entries.length === 0 ? (
        <p className="py-12 text-center text-white/60 text-sm">No losses.</p>
      ) : (
        <ul className="divide-y divide-white/5">
          {data.data.entries.map((l) => {
            const undone = Number(l.amount) < 0;
            return (
              <li
                key={l.id}
                className="px-6 sm:px-8 py-4 flex flex-wrap items-center justify-between gap-2 text-sm"
              >
                <div>
                  <p className="font-bold text-white">
                    {l.userName ?? "Deleted account"}
                  </p>
                  <p className="text-white/60">
                    {unitName(l.kind, Math.abs(l.units))}{" "}
                    {undone ? "recovered" : "spent"} ·{" "}
                    {new Date(l.createdAt).toLocaleDateString()}
                  </p>
                </div>
                <p
                  className={`font-bold ${undone ? "text-green-300" : "text-red-300"}`}
                >
                  {undone ? "Loss undone " : "Loss "}
                  {formatCurrency(Math.abs(Number(l.amount)), l.currency)}
                </p>
              </li>
            );
          })}
        </ul>
      )}
      {data && (
        <AdminListPager
          page={data.pagination.page}
          totalPages={data.pagination.totalPages}
          busy={isFetching}
          label="losses"
          onPage={setPage}
        />
      )}
    </section>
  );
}
