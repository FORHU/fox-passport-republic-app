import type { Metadata } from "next";
import MatchRequestDetailClient from "@/features/match/components/MatchRequestDetailClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Match request",
  description: "One match request with an Event Foxer.",
};

export default async function MatchRequestPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return (
    <div className="min-h-screen bg-background bg-gradient-dark text-text-main font-body">
      <MatchRequestDetailClient id={id} />
    </div>
  );
}
