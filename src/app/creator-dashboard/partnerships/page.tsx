"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePartnershipProposals } from "@/features/partnership/hooks/usePartnerships";
import { ProposalList } from "@/features/partnership/components/ProposalList";
import { IncomingInvestmentList } from "@/features/partnership/components/IncomingInvestmentList";
import ProposePartnershipModal from "@/features/partnership/components/ProposePartnershipModal";
import { FundingRequestsPanel } from "@/features/funding-request/components/FundingRequestsPanel";
import type { FundingRequest } from "@/features/funding-request/types/fundingRequest.types";
import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import { useRoleAccess } from "@/shared/auth/useRoleAccess";

type Tab = "incoming" | "sent" | "active" | "investments" | "funding";

const TAB_LABEL: Record<Tab, string> = {
  incoming: "Incoming Proposals",
  sent: "Sent Proposals",
  active: "Active Partnerships",
  investments: "Investments to Review",
  funding: "Funding Requests",
};

export default function PartnershipsDashboardPage() {
  const access = useRoleAccess();
  // Mayors and Event Owners decide on investments aimed at what they own;
  // Event Foxers ask for funding and Investors answer it (api#537).
  const ownsTargets = access.canManageVenues || access.canManageEvents;
  const canAskFunding = access.canManageEvents;
  const canAnswerFunding = access.canProposePartnerships;
  const tabs: Tab[] = [
    "incoming",
    "sent",
    "active",
    ...(ownsTargets ? (["investments"] as Tab[]) : []),
    ...(canAskFunding || canAnswerFunding ? (["funding"] as Tab[]) : []),
  ];

  const [activeTab, setActiveTab] = useState<Tab>("incoming");
  // A notification can open a tab directly (`?tab=investments`). The tabs
  // depend on permissions, which arrive after the first render, so the asked
  // tab is opened once it is there; a tab this viewer lacks is ignored.
  const tabKey = tabs.join(",");
  const openedFromLink = useRef(false);
  useEffect(() => {
    if (openedFromLink.current) return;
    const wanted = new URLSearchParams(window.location.search).get("tab");
    if (wanted && tabKey.split(",").includes(wanted)) {
      setActiveTab(wanted as Tab);
      openedFromLink.current = true;
    }
  }, [tabKey]);

  const [answering, setAnswering] = useState<FundingRequest | null>(null);

  // Basic example using the hook, in reality you'd probably fetch differently for incoming vs sent
  // For V1, the backend returns everything for the user based on context
  const { data: proposals = [], isLoading } = usePartnershipProposals();

  const incomingProposals = proposals.filter(
    (p: any) => p.canAccept || p.canReject,
  ); // Simplistic filter for incoming
  const sentProposals = proposals.filter(
    (p: any) => p.canWithdraw || (p.status === "pending" && !p.canAccept),
  );
  const activePartnerships = proposals.filter(
    (p: any) => p.status === "accepted",
  );

  const getActiveList = () => {
    switch (activeTab) {
      case "incoming":
        return incomingProposals;
      case "sent":
        return sentProposals;
      case "active":
        return activePartnerships;
      default:
        return [];
    }
  };

  return (
    <div className="bg-canvas text-white min-h-screen font-body antialiased">
      <DashboardHeader />
      <main className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8 py-10 pt-32 space-y-8">
        <div>
          <h1 className="text-3xl font-bold text-white mb-2">Partnerships</h1>
          <p className="text-white/60">
            Manage your incoming proposals and sent partnership requests.
          </p>
        </div>

        <div className="flex gap-4 border-b border-white/10 overflow-x-auto">
          {tabs.map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              className={`pb-4 px-2 font-medium transition-colors border-b-2 whitespace-nowrap ${
                activeTab === tab
                  ? "text-white border-accent"
                  : "text-white/50 border-transparent hover:text-white"
              }`}
            >
              {TAB_LABEL[tab]}
            </button>
          ))}
        </div>

        {activeTab === "investments" && ownsTargets ? (
          <IncomingInvestmentList />
        ) : activeTab === "funding" && (canAskFunding || canAnswerFunding) ? (
          <FundingRequestsPanel
            canAsk={canAskFunding}
            canAnswer={canAnswerFunding}
            onAnswer={setAnswering}
          />
        ) : (
          <ProposalList
            proposals={getActiveList()}
            isLoading={isLoading}
            emptyMessage={`No ${activeTab} partnerships found.`}
          />
        )}
      </main>

      {answering && (
        <ProposePartnershipModal
          targetEventId={answering.eventId}
          targetName={answering.event?.name ?? "Event"}
          fundingRequestId={answering.id}
          onClose={() => setAnswering(null)}
        />
      )}
    </div>
  );
}
