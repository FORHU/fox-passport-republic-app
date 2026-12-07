"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import Link from "next/link";
import { MessageCircle } from "lucide-react";
import {
  ClientMatchRequest,
  OutgoingMatchGroup,
  IncomingMatchRequest,
} from "@/features/gamification/api/passport";
import { useRespondToMatch } from "@/features/gamification/hooks/usePassport";
import { Money } from "@/shared/components/ui/Money";
import { DeclineMatchDialog } from "@/features/gamification/components/passport/DeclineMatchDialog";
import { MatchPreviewSheet } from "@/features/gamification/components/passport/MatchPreviewSheet";
import { matchDeclineReasonLabel } from "@/features/gamification/lib/matchDeclineReasons";

export interface MessageButtonRenderProps {
  otherUserId: string;
  otherUserName: string;
  otherUserImgId?: string | null;
  contextType?: string;
  contextId?: string;
  contextLabel?: string;
  label?: string;
  className?: string;
}

export interface PassportMatchesTabProps {
  isEventFoxer: boolean;
  isProvider: boolean;
  clientInboxPage: any;
  clientInboxLoading: boolean;
  clientInboxAll: ClientMatchRequest[];
  onLoadMoreClientInbox: () => void;
  outgoingGroups: OutgoingMatchGroup[];
  outgoingLoading: boolean;
  incomingRequests: IncomingMatchRequest[];
  incomingLoading: boolean;
  renderMessageButton?: (props: MessageButtonRenderProps) => React.ReactNode;
}

type MatchSubTab = "client-inbox" | "outgoing" | "incoming";

const SUB_TAB_LABEL: Record<MatchSubTab, string> = {
  "client-inbox": "Client Inbox",
  outgoing: "My Requests",
  incoming: "Incoming",
};

/** The heading over the list when it is the user's only one. */
const SUB_TAB_HEADING: Record<MatchSubTab, string> = {
  "client-inbox": "Client Inbox",
  outgoing: "My Requests",
  incoming: "Incoming requests",
};

const statusColor = (s: string) => {
  if (s === "accepted" || s === "approved") return "#ADD13F";
  if (s === "declined" || s === "rejected") return "#CF3D34";
  if (s === "secured") return "#C4E85A";
  return "#D99A26";
};

const statusLabel = (s: string) => {
  if (s === "accepted" || s === "approved") return "Approved";
  if (s === "declined" || s === "rejected") return "Declined";
  if (s === "secured") return "Secured";
  return "Pending";
};

export function PassportMatchesTab({
  isEventFoxer,
  isProvider,
  clientInboxPage,
  clientInboxLoading,
  clientInboxAll,
  onLoadMoreClientInbox,
  outgoingGroups,
  outgoingLoading,
  incomingRequests,
  incomingLoading,
  renderMessageButton,
}: PassportMatchesTabProps) {
  const router = useRouter();
  // The lists this user has: an Event Foxer's inbox and own requests, a
  // Supplier's incoming package requests. The page opens on the first of
  // them, never on one the user can't see (it used to open a Mayor on the
  // hidden Client Inbox, empty, with their requests a click away).
  const subTabs: MatchSubTab[] = [
    ...(isEventFoxer ? (["client-inbox", "outgoing"] as const) : []),
    ...(isProvider ? (["incoming"] as const) : []),
  ];
  const [pickedSubTab, setMatchSubTab] = useState<MatchSubTab | null>(null);
  const matchSubTab: MatchSubTab =
    pickedSubTab && subTabs.includes(pickedSubTab)
      ? pickedSubTab
      : (subTabs[0] ?? "client-inbox");
  const respondMutation = useRespondToMatch();
  // The invite being declined; the dialog asks why (api#447).
  const [declining, setDeclining] = useState<IncomingMatchRequest | null>(null);
  // The request whose whole plan is open in the side panel (api#600).
  const [previewing, setPreviewing] = useState<IncomingMatchRequest | null>(
    null,
  );

  return (
    <motion.div
      key="matches"
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: -20 }}
      className="relative z-20 space-y-12"
    >
      {/* New match requests (with the venue step and quotations) live on
          their own page (app#445); this tab keeps the older matches. */}
      <Link
        href="/match-requests"
        className="flex items-center justify-between gap-4 rounded-2xl border border-accent/30 bg-accent/10 px-5 py-4 text-sm text-white transition-colors hover:border-accent/50"
      >
        <span>
          <span className="block font-bold">Match requests</span>
          <span className="block text-white/60">
            Requests you sent to Event Foxers, and ones waiting for your answer.
          </span>
        </span>
        <span aria-hidden className="text-accent">
          →
        </span>
      </Link>

      {/* A switcher only when there is something to switch between; one
          list is shown at once under its heading. */}
      {subTabs.length > 1 && (
        <div className="flex justify-center overflow-x-auto no-scrollbar px-2">
          <div className="bg-white/5 p-1 rounded-full border border-white/10 flex shrink-0">
            {subTabs.map((tab) => (
              <button
                key={tab}
                onClick={() => setMatchSubTab(tab)}
                className={`px-3 sm:px-8 py-2 rounded-full font-bold text-xs transition-all cursor-pointer ${
                  matchSubTab === tab
                    ? "bg-accent text-black shadow-glow-accent"
                    : "text-white/40 hover:text-white"
                }`}
              >
                {SUB_TAB_LABEL[tab]}
                {tab === "client-inbox" &&
                  (clientInboxPage?.total ?? 0) > 0 && (
                    <span className="ml-1.5 inline-flex items-center justify-center h-4 w-4 rounded-full bg-[#5C62D6] text-white text-[9px] font-black">
                      {clientInboxPage!.total}
                    </span>
                  )}
              </button>
            ))}
          </div>
        </div>
      )}
      {subTabs.length === 1 && (
        // Sits close to its list. Tailwind 4's space-y puts the 3rem gap as
        // this heading's bottom margin, so mb-4 replaces it.
        <h3 className="font-display font-bold text-lg text-white mb-4">
          {SUB_TAB_HEADING[subTabs[0]]}
        </h3>
      )}

      {/* ── Client Inbox ── */}
      {matchSubTab === "client-inbox" && (
        <div className="space-y-3">
          {clientInboxLoading && clientInboxAll.length === 0 ? (
            <div className="flex flex-col items-center py-20 gap-3 opacity-30">
              <span className="material-symbols-outlined text-6xl animate-pulse">
                person_search
              </span>
              <p className="text-sm text-white/60">Loading requests…</p>
            </div>
          ) : clientInboxAll.length === 0 ? (
            <div className="flex flex-col items-center py-20 gap-3 opacity-20 text-center">
              <span className="material-symbols-outlined text-6xl">
                person_search
              </span>
              <p className="font-display font-bold text-lg text-white">
                No client requests yet
              </p>
              <p className="text-sm text-white/50">
                When someone matches with you, their request will appear here.
              </p>
            </div>
          ) : (
            <>
              {clientInboxAll.map((req: ClientMatchRequest) => {
                const awaitingPayment =
                  req.requestStatus === "approved" &&
                  req.bookingStatus === "pending";
                const sc = awaitingPayment
                  ? "#D99A26"
                  : statusColor(req.requestStatus);
                return (
                  <div
                    key={req.id}
                    role={req.bookingId ? "button" : undefined}
                    tabIndex={req.bookingId ? 0 : undefined}
                    onClick={() =>
                      req.bookingId && router.push(`/booking/${req.bookingId}`)
                    }
                    className={`group relative rounded-2xl border overflow-hidden transition-all hover:scale-[1.01] ${
                      req.bookingId ? "cursor-pointer" : ""
                    }`}
                    style={{
                      borderColor: `${sc}20`,
                      background: `linear-gradient(135deg, color-mix(in srgb, var(--color-white) 4%, transparent) 0%, color-mix(in srgb, var(--color-white) 2%, transparent) 100%)`,
                    }}
                  >
                    <div
                      className="absolute left-0 top-0 bottom-0 w-1 rounded-l-2xl"
                      style={{ backgroundColor: sc }}
                    />
                    <div className="pl-5 pr-4 py-4 flex items-center gap-4">
                      <div className="h-12 w-12 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center text-sm font-black text-white/50 overflow-hidden shrink-0">
                        {req.client?.imgId ? (
                          <img
                            src={`https://fox-passport-republic-assets.s3.ap-southeast-1.amazonaws.com/${req.client.imgId}`}
                            className="h-full w-full object-cover"
                            alt=""
                          />
                        ) : (
                          (req.client?.name?.charAt(0)?.toUpperCase() ?? "?")
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="font-bold text-white text-sm leading-tight truncate">
                          {req.client?.name}
                        </p>
                        <p className="text-[10px] text-white/40 font-medium truncate mt-0.5">
                          {req.name}
                        </p>
                        <div className="flex items-center gap-2 mt-1 flex-wrap">
                          <span className="text-[9px] font-black text-white/25 uppercase tracking-widest">
                            {req.guestCount} guests
                          </span>
                          <span className="text-white/10">·</span>
                          <span className="text-[9px] font-black text-white/25 uppercase tracking-widest">
                            {new Date(req.startAt).toLocaleDateString("en-US", {
                              month: "short",
                              day: "numeric",
                              year: "numeric",
                            })}
                          </span>
                        </div>
                        {req.template && (
                          <p
                            className="text-[9px] mt-1"
                            style={{ color: `${sc}99` }}
                          >
                            Based on: {req.template.name}
                          </p>
                        )}
                      </div>
                      {req.client?.id && (
                        <div onClick={(e) => e.stopPropagation()}>
                          {renderMessageButton ? (
                            renderMessageButton({
                              otherUserId: req.client.id,
                              otherUserName: req.client.name,
                              otherUserImgId: req.client.imgId,
                              contextType: "match_request",
                              contextId: req.id,
                              contextLabel: req.name,
                              label: "",
                              className:
                                "h-8 w-8 rounded-full bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all shrink-0",
                            })
                          ) : (
                            <Link
                              href={`/messages?userId=${req.client.id}&contextType=match_request&contextId=${req.id}`}
                              className="h-8 w-8 rounded-full bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all shrink-0"
                              title="Message"
                            >
                              <MessageCircle className="h-4 w-4" />
                            </Link>
                          )}
                        </div>
                      )}
                      <div className="flex flex-col items-end gap-2 shrink-0">
                        {req.totalAmount > 0 && (
                          <span className="text-sm font-black text-white">
                            <Money amount={req.totalAmount} />
                          </span>
                        )}
                        <span
                          className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full"
                          style={{
                            color: sc,
                            backgroundColor: `${sc}18`,
                            border: `1px solid ${sc}30`,
                          }}
                        >
                          {awaitingPayment
                            ? "Awaiting Payment"
                            : statusLabel(req.requestStatus)}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}
              {clientInboxPage?.hasMore && (
                <button
                  onClick={onLoadMoreClientInbox}
                  disabled={clientInboxLoading}
                  className="w-full py-3.5 rounded-2xl border border-white/10 text-white/40 hover:text-white hover:border-white/20 hover:bg-white/5 text-xs font-black uppercase tracking-widest transition-all disabled:opacity-30 flex items-center justify-center gap-2 cursor-pointer"
                >
                  {clientInboxLoading ? (
                    <>
                      <span className="material-symbols-outlined text-base animate-spin">
                        autorenew
                      </span>{" "}
                      Loading…
                    </>
                  ) : (
                    <>
                      <span className="material-symbols-outlined text-base">
                        expand_more
                      </span>{" "}
                      Load More
                    </>
                  )}
                </button>
              )}
            </>
          )}
        </div>
      )}

      {/* ── My Requests (Outgoing) ── */}
      {matchSubTab === "outgoing" && (
        <div className="space-y-4">
          {outgoingLoading ? (
            <div className="flex flex-col items-center py-20 gap-3 opacity-30">
              <span className="material-symbols-outlined text-6xl animate-pulse">
                handshake
              </span>
              <p className="text-sm text-white/60">Loading requests…</p>
            </div>
          ) : outgoingGroups.length === 0 ? (
            <div className="flex flex-col items-center py-20 gap-3 opacity-20 text-center">
              <span className="material-symbols-outlined text-6xl">
                handshake
              </span>
              <p className="font-display font-bold text-lg text-white">
                No match requests yet
              </p>
              <p className="text-sm text-white/50">
                Match providers to your event templates to get started.
              </p>
            </div>
          ) : (
            outgoingGroups.map((group: OutgoingMatchGroup) => (
              <div
                key={group.templateId}
                className="rounded-2xl border border-white/5 overflow-hidden"
                style={{
                  background:
                    "color-mix(in srgb, var(--color-white) 2%, transparent)",
                }}
              >
                <div className="flex items-center gap-3 px-5 py-3.5 border-b border-white/5 bg-accent/5">
                  <span className="material-symbols-outlined text-accent text-base">
                    event
                  </span>
                  <div className="min-w-0">
                    <p className="font-bold text-white text-sm truncate">
                      {group.templateName}
                    </p>
                    <p className="text-[9px] text-white/30 uppercase tracking-widest">
                      {group.targetCity}
                      {group.targetState ? `, ${group.targetState}` : ""} ·{" "}
                      {group.category}
                    </p>
                  </div>
                </div>
                <div className="divide-y divide-white/5">
                  {group.requests.map((req) => {
                    const sc = statusColor(req.matchRequestStatus);
                    return (
                      <div
                        key={req.id}
                        className="flex items-center gap-3 px-5 py-3.5 hover:bg-white/3 transition-colors"
                      >
                        <div className="h-9 w-9 rounded-xl bg-white/10 flex items-center justify-center text-xs font-black text-white/40 overflow-hidden shrink-0">
                          {req.provider?.imgId ? (
                            <img
                              src={req.provider.imgId}
                              className="h-full w-full object-cover"
                              alt=""
                            />
                          ) : (
                            (req.provider?.name?.charAt(0)?.toUpperCase() ??
                            "?")
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-white truncate">
                            {req.provider?.name ?? "Unknown"}
                          </p>
                          <p className="text-[9px] text-white/30 uppercase tracking-widest">
                            {req.item?.name} · {req.type}
                          </p>
                          {req.matchRequestStatus === "declined" &&
                            req.declineReason && (
                              <p className="mt-1 text-xs text-red-300/80">
                                {matchDeclineReasonLabel(req.declineReason)}
                                {req.declineNote ? `: ${req.declineNote}` : ""}
                              </p>
                            )}
                        </div>
                        {req.provider?.id && (
                          <div onClick={(e) => e.stopPropagation()}>
                            {renderMessageButton ? (
                              renderMessageButton({
                                otherUserId: req.provider.id,
                                otherUserName: req.provider.name,
                                otherUserImgId: req.provider.imgId,
                                contextType: "match_request",
                                contextId: req.id,
                                contextLabel: req.item?.name ?? req.type,
                                label: "",
                                className:
                                  "h-7 w-7 rounded-full bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all shrink-0",
                              })
                            ) : (
                              <Link
                                href={`/messages?userId=${req.provider.id}&contextType=match_request&contextId=${req.id}`}
                                className="h-7 w-7 rounded-full bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all shrink-0"
                                title="Message"
                              >
                                <MessageCircle className="h-3.5 w-3.5" />
                              </Link>
                            )}
                          </div>
                        )}
                        <span
                          className="text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full shrink-0"
                          style={{
                            color: sc,
                            backgroundColor: `${sc}18`,
                            border: `1px solid ${sc}30`,
                          }}
                        >
                          {statusLabel(req.matchRequestStatus)}
                        </span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* ── Incoming Requests ── */}
      {matchSubTab === "incoming" && (
        <div className="space-y-3">
          {incomingLoading ? (
            <div className="flex flex-col items-center py-20 gap-3 opacity-30">
              <span className="material-symbols-outlined text-6xl animate-pulse">
                inbox
              </span>
              <p className="text-sm text-white/60">Loading requests…</p>
            </div>
          ) : incomingRequests.length === 0 ? (
            <div className="flex flex-col items-center py-20 gap-3 opacity-20 text-center">
              <span className="material-symbols-outlined text-6xl">inbox</span>
              <p className="font-display font-bold text-lg text-white">
                No incoming requests
              </p>
              <p className="text-sm text-white/50">
                Event Foxers will appear here when they match your listings.
              </p>
            </div>
          ) : (
            incomingRequests.map((req: IncomingMatchRequest) => {
              const sc = statusColor(req.matchRequestStatus);
              return (
                <div
                  key={req.id}
                  role="button"
                  tabIndex={0}
                  aria-label={`See the plan for ${req.template.name}`}
                  onClick={() => setPreviewing(req)}
                  onKeyDown={(e) => {
                    if (e.target !== e.currentTarget) return;
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setPreviewing(req);
                    }
                  }}
                  className="group relative rounded-2xl border border-white/10 overflow-hidden transition-all hover:scale-[1.01] hover:border-white/20 cursor-pointer"
                  style={{
                    background:
                      "color-mix(in srgb, var(--color-white) 3%, transparent)",
                  }}
                >
                  <div className="px-4 py-4 flex items-center gap-4">
                    <div className="h-12 w-12 rounded-2xl bg-white/10 border border-white/10 flex items-center justify-center text-sm font-black text-white/50 overflow-hidden shrink-0">
                      {req.template.owner?.imgId ? (
                        <img
                          src={req.template.owner.imgId}
                          className="h-full w-full object-cover"
                          alt=""
                        />
                      ) : (
                        (req.template.owner?.name?.charAt(0)?.toUpperCase() ??
                        "?")
                      )}
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="font-bold text-white text-sm truncate">
                        {req.template.owner?.name}
                      </p>
                      <p className="text-[10px] text-white/40 truncate mt-0.5">
                        {req.template.name}
                      </p>
                      <p className="text-[9px] text-white/25 uppercase tracking-widest mt-0.5">
                        {req.item?.name}
                      </p>
                    </div>
                    {req.template.owner?.id && (
                      <div onClick={(e) => e.stopPropagation()}>
                        {renderMessageButton ? (
                          renderMessageButton({
                            otherUserId: req.template.owner.id,
                            otherUserName: req.template.owner.name,
                            otherUserImgId: req.template.owner.imgId,
                            contextType: "match_request",
                            contextId: req.id,
                            contextLabel: req.template.name,
                            label: "",
                            className:
                              "h-8 w-8 rounded-full bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all shrink-0",
                          })
                        ) : (
                          <Link
                            href={`/messages?userId=${req.template.owner.id}&contextType=match_request&contextId=${req.id}`}
                            className="h-8 w-8 rounded-full bg-white/5 border border-white/10 text-white/50 hover:text-white hover:bg-white/10 flex items-center justify-center transition-all shrink-0"
                            title="Message"
                          >
                            <MessageCircle className="h-4 w-4" />
                          </Link>
                        )}
                      </div>
                    )}
                    {/* One width for the answer buttons and every status, so
                        the message buttons line up down the list. */}
                    {req.matchRequestStatus === "pending" ? (
                      // Answered in the plan's panel, with the plan in view.
                      <button
                        onClick={() => setPreviewing(req)}
                        className="w-24 px-3 py-1.5 rounded-xl bg-[#ADD13F]/10 border border-[#ADD13F]/30 text-[#ADD13F] text-[10px] font-black hover:bg-[#ADD13F]/20 transition-all cursor-pointer shrink-0"
                      >
                        Review
                      </button>
                    ) : (
                      <span
                        className="w-24 text-center text-[9px] font-black uppercase tracking-widest px-2.5 py-1 rounded-full shrink-0"
                        style={{
                          color: sc,
                          backgroundColor: `${sc}18`,
                          border: `1px solid ${sc}30`,
                        }}
                      >
                        {statusLabel(req.matchRequestStatus)}
                      </span>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      <MatchPreviewSheet
        request={previewing}
        onOpenChange={(open) => {
          if (!open) setPreviewing(null);
        }}
        responding={respondMutation.isPending}
        onAccept={(req) =>
          respondMutation.mutate(
            { matchId: req.id, type: req.type, status: "accepted" },
            { onSuccess: () => setPreviewing(null) },
          )
        }
        onDecline={(req) => {
          setPreviewing(null);
          setDeclining(req);
        }}
      />

      <DeclineMatchDialog
        open={declining !== null}
        onOpenChange={(open) => {
          if (!open) setDeclining(null);
        }}
        subtitle={
          declining
            ? `${declining.template.name} · ${declining.item?.name ?? declining.type}`
            : undefined
        }
        onDecline={async (reason, note) => {
          if (!declining) return;
          await respondMutation.mutateAsync({
            matchId: declining.id,
            type: declining.type,
            status: "declined",
            decline: { reason, note },
          });
        }}
      />
    </motion.div>
  );
}
