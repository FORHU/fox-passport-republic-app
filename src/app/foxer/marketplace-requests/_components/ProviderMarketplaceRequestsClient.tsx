"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { toast } from "sonner";
import {
  canDeclineBooked,
  fetchProviderMarketplaceItems,
  isPaidBooked,
  reviewLineItem,
  type ProviderDashboard,
  type ProviderLineItem,
} from "@/features/event/api/marketplaceItems";
import { blockVenueDate } from "@/features/venue/api/venues";
import { LineItemStatusBadge } from "@/features/event/components/LineItemStatusBadge";
import {
  SupplierDeclineDialog,
  type SupplierDeclineValue,
} from "@/features/event/components/SupplierDeclineDialog";
import { Money } from "@/shared/components/ui/Money";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { formatDay, localDay } from "@/shared/lib/eventEdit";

type Kind = "asset" | "service" | "venue";

const itemName = (item: ProviderLineItem) =>
  item.asset?.name ?? item.service?.name ?? item.venue?.name ?? "Item";

/**
 * Provider-facing confirm/reject for ad-hoc marketplace picks. Deliberately
 * shows every status, not just pending_provider_confirmation — a provider
 * who declined or confirmed something recently benefits from seeing the
 * outcome, not just the queue of new asks. Confirm/reject both route
 * through the same PATCH /event-transactions/:id/review endpoint the
 * citizen-facing cancel action uses; the server (TransactionStatusSvc)
 * decides who's allowed to do what, not this page.
 */
export default function ProviderMarketplaceRequestsClient() {
  const [data, setData] = useState<ProviderDashboard | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  // The request (`reject`) or booked line (`decline`, ADR 0010) a Provider or
  // Mayor is saying no to, and why (api#476).
  const [declining, setDeclining] = useState<{
    item: ProviderLineItem;
    kind: Kind;
    action: "reject" | "decline";
  } | null>(null);

  const load = useCallback(async () => {
    setLoadError(false);
    try {
      const result = await fetchProviderMarketplaceItems();
      setData(result);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const handleConfirm = async (item: ProviderLineItem, kind: Kind) => {
    setBusyId(item.id);
    try {
      await reviewLineItem(item.id, kind, "confirm");
      toast.success("Confirmed");
      await load();
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Something went wrong";
      toast.error(message);
    } finally {
      setBusyId(null);
    }
  };

  /**
   * Says no with the Supplier's reason and note. Rejects to keep the dialog
   * open when the API refuses. Blocking the venue's day runs afterwards and on
   * its own: if it fails the decline still stands, and the venue is told to
   * block the day from its calendar.
   */
  const handleDecline = async ({ reason, note, blockDay }: SupplierDeclineValue) => {
    if (!declining) return;
    const { item, kind, action } = declining;
    setBusyId(item.id);
    try {
      try {
        await reviewLineItem(item.id, kind, action, { reason, note });
      } catch (error: unknown) {
        // Paid meanwhile, or already answered: the API says which.
        toast.error(
          getApiErrorMessage(error, "We couldn't update that request. Try again."),
        );
        throw error;
      }
      toast.success(
        action === "decline"
          ? "You declined. The host and the citizen were told."
          : "Declined. They've been told.",
      );

      const day = localDay(item.event.startAt);
      if (blockDay && kind === "venue" && item.venueId && day) {
        try {
          await blockVenueDate(item.venueId, day);
        } catch {
          toast.warning(
            `We couldn't block ${formatDay(item.event.startAt)}. Block it from your venue's calendar.`,
          );
        }
      }
    } finally {
      setBusyId(null);
      await load();
    }
  };

  const rows: { item: ProviderLineItem; kind: Kind }[] = data
    ? [
        ...data.assets.map((item) => ({ item, kind: "asset" as const })),
        ...data.services.map((item) => ({ item, kind: "service" as const })),
        ...data.venues.map((item) => ({ item, kind: "venue" as const })),
      ]
    : [];

  // Awaiting-confirmation first, so the action a provider actually needs to
  // take is never buried below already-resolved history.
  rows.sort((a, b) => {
    const rank = (s: string) =>
      s === "pending_provider_confirmation" ? 0 : s === "pending" ? 1 : 2;
    return rank(a.item.status) - rank(b.item.status);
  });

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-10">
      <div className="max-w-4xl mx-auto">
        <Link
          href="/"
          className="text-xs text-white/40 hover:text-white/70 transition-colors mb-3 inline-block"
        >
          ← Home
        </Link>
        <h1 className="text-2xl font-display font-bold mb-2">
          Marketplace Requests
        </h1>
        <p className="text-sm text-white/50 mb-8">
          Requests and bookings for your listings. Confirm what you can
          fulfil and decline what you can&apos;t; requests you don&apos;t
          answer expire and release back to availability. You can still
          decline a booked event until the citizen pays, and its host is then
          asked to replace you.
        </p>

        {loading ? (
          <div className="space-y-3">
            {[1, 2, 3].map((i) => (
              <div key={i} className="h-20 rounded-xl bg-white/5 animate-pulse" />
            ))}
          </div>
        ) : loadError ? (
          <div className="text-sm text-red-400 flex items-center gap-3">
            Failed to load your requests.
            <button onClick={load} className="underline hover:text-white">
              Retry
            </button>
          </div>
        ) : rows.length === 0 ? (
          <p className="text-sm text-white/40">No requests yet.</p>
        ) : (
          <div className="space-y-3">
            {rows.map(({ item, kind }) => {
              const isBusy = busyId === item.id;
              const isPending = item.status === "pending_provider_confirmation";
              const declinable = canDeclineBooked(item);
              const paid = isPaidBooked(item);
              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-4 bg-white/5 rounded-xl p-4 border border-white/10"
                >
                  <div className="min-w-0">
                    <p className="text-[10px] uppercase tracking-wider text-white/30 font-bold mb-0.5">
                      {kind}
                    </p>
                    <p className="text-sm font-bold text-white truncate">
                      {itemName(item)}
                    </p>
                    <p className="text-xs text-white/40 truncate">
                      {item.event.name}
                      {item.event.client?.name
                        ? ` · ${item.event.client.name}`
                        : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3 shrink-0">
                    <span className="text-sm font-bold text-white">
                      <Money amount={item.agreedPrice ?? 0} />
                    </span>
                    <LineItemStatusBadge
                      status={item.status}
                      confirmationDeadline={item.confirmationDeadline}
                    />
                    {isPending && (
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleConfirm(item, kind)}
                          disabled={isBusy}
                          className="h-8 px-3 rounded-full bg-accent text-black text-xs font-bold hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          {isBusy ? "…" : "Confirm"}
                        </button>
                        <button
                          onClick={() =>
                            setDeclining({ item, kind, action: "reject" })
                          }
                          disabled={isBusy}
                          className="h-8 px-3 rounded-full bg-white/10 text-white/70 text-xs font-bold hover:bg-red-500/20 hover:text-red-400 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                        >
                          Decline
                        </button>
                      </div>
                    )}
                    {declinable && (
                      <button
                        onClick={() =>
                          setDeclining({ item, kind, action: "decline" })
                        }
                        disabled={isBusy}
                        className="h-8 px-3 rounded-full border border-red-500/40 text-red-400 text-xs font-bold hover:bg-red-500/10 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        {isBusy ? "…" : "Decline"}
                      </button>
                    )}
                    {paid && (
                      <span
                        className="text-[11px] text-white/40"
                        title="The citizen has paid, so only the cancellation policy applies."
                      >
                        Paid
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {declining && (
        <SupplierDeclineDialog
          // A fresh form for each line.
          key={`${declining.action}:${declining.item.id}`}
          open
          onOpenChange={(open) => {
            if (!open) setDeclining(null);
          }}
          name={itemName(declining.item)}
          kind={declining.kind}
          eventName={declining.item.event.name}
          eventDate={declining.item.event.startAt}
          canBlockDay={declining.kind === "venue" && !!declining.item.venueId}
          helper={
            declining.action === "decline"
              ? "The event host and the citizen are told, and the host is asked to replace you. You cannot undo this."
              : "They'll be told you can't host it."
          }
          confirmLabel={
            declining.action === "decline" ? "Decline this booking" : "Decline"
          }
          onSubmit={handleDecline}
        />
      )}
    </div>
  );
}
