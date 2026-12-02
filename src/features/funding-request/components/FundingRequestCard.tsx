"use client";

import React from "react";
import { HandCoins, Lock } from "lucide-react";
import { Money } from "@/shared/components/ui/Money";
import {
  FUNDING_NEED_LABEL,
  type FundingRequest,
  type FundingRequestStatus,
} from "../types/fundingRequest.types";

const STATUS_BADGE: Record<
  FundingRequestStatus,
  { label: string; css: string }
> = {
  open: {
    label: "Open",
    css: "bg-yellow-500/20 text-yellow-500 border border-yellow-500/30",
  },
  answered: {
    label: "Answered",
    css: "bg-green-500/20 text-green-500 border border-green-500/30",
  },
  closed: {
    label: "Closed",
    css: "bg-gray-500/20 text-gray-400 border border-gray-500/30",
  },
};

/**
 * One funding request. The Event Foxer who posted it can close it
 * (`onClose`); an Investor answers it with a proposal (`onAnswer`).
 */
export function FundingRequestCard({
  request,
  specialtyName,
  onAnswer,
  onClose,
  busy,
}: {
  request: FundingRequest;
  specialtyName: (slug: string) => string;
  onAnswer?: (request: FundingRequest) => void;
  onClose?: (request: FundingRequest) => void;
  busy?: boolean;
}) {
  const badge = STATUS_BADGE[request.status];
  const answers = request._count?.proposals ?? 0;
  const isClosed = request.status === "closed";

  return (
    <div className="bg-surface border border-white/5 rounded-2xl p-5 hover:border-white/10 transition-colors duration-200">
      <div className="flex flex-col md:flex-row md:items-start justify-between gap-4">
        <div className="flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-white font-bold text-lg">
              {request.event?.name ?? "Event"}
            </h3>
            <span
              className={`px-2.5 py-1 text-xs font-semibold uppercase tracking-wider rounded-md ${badge.css}`}
            >
              {badge.label}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm text-white/60">
            <p>
              <span className="font-medium text-white/40">Needs:</span>{" "}
              {FUNDING_NEED_LABEL[request.needs]}
            </p>
            {request.amountNeeded != null && (
              <p>
                <span className="font-medium text-white/40">Amount:</span>{" "}
                <span className="text-accent">
                  <Money amount={request.amountNeeded} />
                </span>
              </p>
            )}
            {request.event?.startAt && (
              <p>
                <span className="font-medium text-white/40">Event date:</span>{" "}
                {new Date(request.event.startAt).toLocaleDateString()}
              </p>
            )}
            {request.requester?.name && (
              <p>
                <span className="font-medium text-white/40">By:</span>{" "}
                {request.requester.name}
              </p>
            )}
            <p>
              <span className="font-medium text-white/40">Answers:</span>{" "}
              {answers}
            </p>
          </div>

          <div className="text-white/80 text-sm leading-relaxed line-clamp-3">
            {request.purpose}
          </div>

          {request.servicesNeeded.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {request.servicesNeeded.map((slug) => (
                <span
                  key={slug}
                  className="px-2.5 py-1 rounded-md bg-white/5 border border-white/10 text-xs text-white/70"
                >
                  {specialtyName(slug)}
                </span>
              ))}
            </div>
          )}
        </div>

        {!isClosed && (onAnswer || onClose) && (
          <div className="flex shrink-0 flex-wrap items-center gap-2">
            {onAnswer && (
              <button
                type="button"
                onClick={() => onAnswer(request)}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-accent hover:bg-accent-hover text-black text-sm font-bold transition disabled:opacity-50"
              >
                <HandCoins className="w-4 h-4" />
                Answer with a proposal
              </button>
            )}
            {onClose && (
              <button
                type="button"
                onClick={() => onClose(request)}
                disabled={busy}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white/70 text-sm font-medium transition disabled:opacity-50"
              >
                <Lock className="w-4 h-4" />
                Close
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
