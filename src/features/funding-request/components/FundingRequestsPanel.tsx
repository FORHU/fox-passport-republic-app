"use client";

import React, { useState } from "react";
import { Plus } from "lucide-react";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { useProviderSpecialties } from "@/shared/api/providerSpecialties";
import type { FundingRequest } from "../types/fundingRequest.types";
import {
  useCloseFundingRequest,
  useMyFundingRequests,
  useMyUpcomingEvents,
  useOpenFundingRequests,
} from "../hooks/useFundingRequests";
import { FundingRequestCard } from "./FundingRequestCard";
import { CreateFundingRequestForm } from "./CreateFundingRequestForm";

function Skeleton() {
  return (
    <div className="space-y-4">
      {[1, 2].map((i) => (
        <div
          key={i}
          className="animate-pulse bg-white/5 border border-white/10 rounded-2xl h-36"
        />
      ))}
    </div>
  );
}

function Empty({ children }: { children: React.ReactNode }) {
  return (
    <div className="py-10 flex flex-col items-center justify-center text-center border border-dashed border-white/10 rounded-2xl bg-white/5">
      <p className="text-white/50">{children}</p>
    </div>
  );
}

/**
 * Funding requests (api#537 phase 4). An Event Foxer posts and closes their
 * own; an Investor sees every open one and answers with a proposal, which the
 * page opens through `onAnswer` (the proposal form lives in another feature).
 */
export function FundingRequestsPanel({
  canAsk,
  canAnswer,
  onAnswer,
}: {
  /** Event Foxers (template:manage). */
  canAsk: boolean;
  /** Investors (partnership:propose). */
  canAnswer: boolean;
  onAnswer: (request: FundingRequest) => void;
}) {
  const userId = useAuthStore((s) => s.user?.id);
  const [creating, setCreating] = useState(false);
  const mine = useMyFundingRequests(canAsk);
  const open = useOpenFundingRequests(canAnswer);
  const events = useMyUpcomingEvents(canAsk ? userId : undefined);
  const { data: specialties = [] } = useProviderSpecialties();
  const { mutate: close, isPending: closing } = useCloseFundingRequest();
  const nameOf = (slug: string) =>
    specialties.find((s) => s.slug === slug)?.name ?? slug;

  return (
    <div className="space-y-10">
      {canAsk && (
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-white">Your requests</h2>
              <p className="text-sm text-white/60">
                Ask every Investor for funds or services for one of your
                upcoming events.
              </p>
            </div>
            {!creating && (
              <button
                type="button"
                onClick={() => setCreating(true)}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl bg-accent hover:bg-accent-hover text-black text-sm font-bold transition"
              >
                <Plus className="w-4 h-4" />
                New request
              </button>
            )}
          </div>

          {creating &&
            (events.isLoading ? (
              <Skeleton />
            ) : (
              <CreateFundingRequestForm
                events={events.data ?? []}
                specialties={specialties}
                onDone={() => setCreating(false)}
              />
            ))}

          {mine.isLoading ? (
            <Skeleton />
          ) : (mine.data ?? []).length === 0 ? (
            <Empty>You haven&apos;t asked for funding yet.</Empty>
          ) : (
            <div className="space-y-4">
              {(mine.data ?? []).map((r) => (
                <FundingRequestCard
                  key={r.id}
                  request={r}
                  specialtyName={nameOf}
                  onClose={(req) => close(req.id)}
                  busy={closing}
                />
              ))}
            </div>
          )}
        </section>
      )}

      {canAnswer && (
        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-bold text-white">Open requests</h2>
            <p className="text-sm text-white/60">
              Event Foxers asking for funds or services. Answer with a proposal;
              they decide whether to accept it.
            </p>
          </div>
          {open.isLoading ? (
            <Skeleton />
          ) : (open.data ?? []).length === 0 ? (
            <Empty>No open funding requests right now.</Empty>
          ) : (
            <div className="space-y-4">
              {(open.data ?? []).map((r) => (
                <FundingRequestCard
                  key={r.id}
                  request={r}
                  specialtyName={nameOf}
                  onAnswer={onAnswer}
                />
              ))}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
