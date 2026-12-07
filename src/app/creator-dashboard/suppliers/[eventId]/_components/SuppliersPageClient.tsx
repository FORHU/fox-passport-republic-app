"use client";

import React from "react";
import Link from "next/link";
import { Truck } from "lucide-react";
import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import { EventBidsPanel } from "@/features/event/components/EventBidsPanel";
import { useEventBids } from "@/features/event/hooks/useEventBids";
import { EventSuppliersPanel } from "@/features/messages/components/EventSuppliersPanel";
import InboxMessageButton from "@/features/messages/components/InboxMessageButton";
import { useMyAccess } from "@/features/appointment/hooks/useAppointments";
import { BookedSuppliersPanel } from "@/features/event/components/booked/BookedSuppliersPanel";
import { useBookedEvent } from "@/features/event/hooks/useBookedEvent";
import { HostBookingGuests } from "@/features/booking/components/guests/HostBookingGuests";

/**
 * One Event's Suppliers and the bids for its open slots. Composes `messages`
 * (who to talk to, and the event's chat with its citizen), `event` (the booked
 * Suppliers and the bids) and `appointment` (whether the viewer is the Owner,
 * who alone may accept a bid) at the app layer.
 */
export default function SuppliersPageClient({ eventId }: { eventId: string }) {
  const access = useMyAccess({ type: "event", id: eventId });
  const isOwner = access.data?.role === "owner";
  // The event's name rides along on every bid; the panel's query is shared,
  // so this doesn't fetch twice.
  const { bids } = useEventBids(eventId);
  // The booked event, when the viewer is its host (null for anyone else).
  const booked = useBookedEvent(eventId);
  const detail = booked.data ?? null;
  const eventName =
    detail?.eventName ?? bids.data?.find((b) => b.event)?.event?.name;

  return (
    <div className="bg-canvas text-white min-h-screen font-body antialiased">
      <DashboardHeader />
      <main className="pt-28 pb-28 sm:pb-20">
        <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8 space-y-8">
          <div>
            <Link
              href="/creator-dashboard"
              className="text-xs text-white/40 hover:text-white/70 transition-colors"
            >
              ← Dashboard
            </Link>
            <h1 className="mt-2 text-2xl font-display font-bold flex items-center gap-2">
              <Truck className="w-6 h-6 text-accent" />
              Suppliers{eventName ? ` · ${eventName}` : ""}
            </h1>
            <p className="mt-1 text-sm text-white/50">
              Message the venue, talent and gear behind this event.
              Conversations go to the event&apos;s shared inbox, so the whole
              team sees them.
            </p>
          </div>

          {detail && (
            <section className="space-y-3" aria-labelledby="booked-title">
              <div>
                <h2
                  id="booked-title"
                  className="text-xs font-bold uppercase tracking-widest text-white/40"
                >
                  Booked Suppliers
                </h2>
                <p className="mt-1 text-xs text-white/40">
                  Who is booked for this event and where each stands. A swap
                  or a new date goes to the citizen, and to the event&apos;s
                  chat with them; nothing changes until they accept.
                </p>
              </div>
              <BookedSuppliersPanel
                detail={detail}
                actions={
                  detail.clientId ? (
                    <InboxMessageButton
                      eventId={eventId}
                      guestId={detail.clientId}
                      label="Open event chat"
                      className="inline-flex h-9 items-center gap-1.5 rounded-full border border-white/15 px-4 text-xs font-bold text-white/80 hover:bg-white/10 disabled:opacity-50"
                    />
                  ) : null
                }
              />
            </section>
          )}

          {detail?.editableBookingId && (
            <section className="space-y-3" aria-labelledby="guests-title">
              <div>
                <h2
                  id="guests-title"
                  className="text-xs font-bold uppercase tracking-widest text-white/40"
                >
                  Guest list
                </h2>
                <p className="mt-1 text-xs text-white/40">
                  Who the citizen is bringing. You see the names once they
                  close the list, never their emails.
                </p>
              </div>
              <div className="rounded-2xl border border-white/10 p-4">
                <HostBookingGuests bookingId={detail.editableBookingId} />
              </div>
            </section>
          )}

          <section className="space-y-3">
            <h2 className="text-xs font-bold uppercase tracking-widest text-white/40">
              Suppliers
            </h2>
            <EventSuppliersPanel eventId={eventId} />
          </section>

          <section className="space-y-3">
            <div>
              <h2 className="text-xs font-bold uppercase tracking-widest text-white/40">
                Bids
              </h2>
              <p className="mt-1 text-xs text-white/40">
                {isOwner
                  ? "Offers for this event's open slots. Accepting one sets its price."
                  : "Offers for this event's open slots. You can turn one down; accepting stays with the event's owner."}
              </p>
            </div>
            <EventBidsPanel eventId={eventId} canAccept={isOwner} />
          </section>
        </div>
      </main>
    </div>
  );
}
