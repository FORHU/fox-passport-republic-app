import type { Metadata } from "next";
import MatchRequestsInboxClient from "@/features/match/components/MatchRequestsInboxClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Match requests",
  description: "Your match requests with Event Foxers.",
};

export default function MatchRequestsPage() {
  return (
    <div className="min-h-screen bg-background bg-gradient-dark text-text-main font-body">
      <MatchRequestsInboxClient />
    </div>
  );
}
