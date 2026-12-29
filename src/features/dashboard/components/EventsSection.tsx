"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import {
  EventItem,
  VenueConfirmation,
} from "@/features/dashboard/data/dashboardData";
import { StatusBadge } from "./StatusBadge";
import { EmptyState } from "./EmptyState";
import { PaginationBar } from "./PaginationBar";

import { Money } from "@/shared/components/ui/Money";
import { assetUrl } from "@/shared/lib/assets";
import {
  STATUS_TONE_CLASS,
  packageStatusLine,
} from "@/shared/lib/packageStanding";

/** What the card says when the venue isn't settled; nothing when it is. */
const VENUE_NOTES: Record<
  Exclude<VenueConfirmation, "confirmed">,
  { text: string; className: string }
> = {
  missing: { text: "No venue confirmed yet", className: "text-yellow-400" },
  pending: {
    text: "Waiting for the venue to confirm",
    className: "text-yellow-400",
  },
  declined: {
    text: "Venue declined, choose another",
    className: "text-red-400",
  },
};

/** Nothing for a confirmed venue, or when the API hasn't said (null). */
function venueNoteFor(ev: EventItem) {
  return ev.venueConfirmation === null || ev.venueConfirmation === "confirmed"
    ? null
    : VENUE_NOTES[ev.venueConfirmation];
}

function bookedPercent(ev: EventItem): number {
  if (ev.booked == null || !ev.capacity) return 0;
  return Math.min(100, (ev.booked / ev.capacity) * 100);
}

interface EventsSectionProps {
  events: EventItem[];
  onDelete?: (id: number | string) => void;
  showViewAllLink?: boolean;
  viewAllHref?: string;
  onEdit?: (id: number | string) => void;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
}

export function EventsSection({
  events,
  onDelete,
  showViewAllLink = true,
  viewAllHref = "/creator-dashboard/events",
  onEdit,
  page,
  totalPages,
  onPageChange,
}: EventsSectionProps) {
  const [confirmDeleteId, setConfirmDeleteId] = React.useState<
    number | string | null
  >(null);
  return (
    <section id="events">
      <div className="flex justify-between items-center mb-6">
        <h2 className="text-2xl font-display font-bold flex items-center gap-2">
          <span className="material-symbols-outlined text-accent">hub</span>
          My Active Events
        </h2>
        {showViewAllLink && (
          <Link
            className="text-xs font-bold text-accent border border-accent/30 px-4 py-2 rounded-full hover:bg-accent hover:text-black transition-all flex items-center gap-1"
            href={viewAllHref}
          >
            View All
            <span className="material-symbols-outlined text-[16px]">
              arrow_forward
            </span>
          </Link>
        )}
      </div>
      <div className="space-y-4">
        {events.length > 0 ? (
          events.map((ev) => {
            const venueNote = venueNoteFor(ev);
            const standing = ev.package ? packageStatusLine(ev.package) : null;
            return (
              // The whole card opens on a click; the title is the button that
              // keyboards and screen readers use, as the card holds others.
              <article
                key={ev.id}
                aria-label={ev.title}
                className={`bg-surface border border-white/5 p-5 rounded-3xl hover:bg-white/5 transition-all group ${onEdit ? "cursor-pointer" : ""}`}
                onClick={() => onEdit?.(ev.id)}
              >
                <div className="flex flex-col sm:flex-row gap-5">
                  <div className="relative w-full sm:w-36 aspect-video sm:aspect-square rounded-2xl overflow-hidden shrink-0">
                    <Image
                      fill
                      src={ev.img || assetUrl("herobackground.jpg")}
                      alt=""
                      className="object-cover group-hover:scale-110 transition-transform duration-700"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src =
                          assetUrl("herobackground.jpg");
                      }}
                    />
                    <div className="absolute top-2 left-2 bg-black/70 backdrop-blur px-2 py-1 rounded text-[10px] font-bold uppercase">
                      {ev.type}
                    </div>
                  </div>
                  <div className="flex-1 flex flex-col justify-between">
                    <div className="flex justify-between items-start">
                      <div>
                        <h3 className="text-xl font-bold mb-2">
                          {onEdit ? (
                            <button
                              type="button"
                              className="cursor-pointer text-left"
                              onClick={(e) => {
                                e.stopPropagation();
                                onEdit(ev.id);
                              }}
                            >
                              {ev.title}
                            </button>
                          ) : (
                            ev.title
                          )}
                        </h3>
                        <div className="flex items-center gap-4 text-sm text-white/50">
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-[16px]">
                              calendar_today
                            </span>
                            {ev.date}
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="material-symbols-outlined text-[16px]">
                              location_on
                            </span>
                            {ev.loc}
                          </span>
                        </div>
                        {standing && (
                          <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1">
                            <span
                              className={`text-xs ${STATUS_TONE_CLASS[standing.tone]}`}
                            >
                              {standing.text}
                            </span>
                            <Link
                              href={`/creator-dashboard/events/${ev.id}/status`}
                              className="inline-flex min-h-6 items-center text-xs font-bold text-accent hover:underline"
                              onClick={(e) => e.stopPropagation()}
                            >
                              See status
                            </Link>
                          </div>
                        )}
                      </div>
                      {/* Display only: an event's status is set by review. */}
                      <StatusBadge currentStatus={ev.status} type="event" />
                    </div>
                    {ev.status === "published" && (
                      <div className="mt-4 grid grid-cols-3 gap-4 border-t border-white/5 pt-4">
                        <div>
                          <div className="text-[10px] text-white/40 uppercase mb-1">
                            Booked
                          </div>
                          <div className="text-sm font-bold">
                            {ev.booked ?? "—"}
                            <span className="text-white/40 font-normal">
                              /{ev.capacity ?? "—"}
                            </span>
                          </div>
                          <div className="h-1.5 w-full bg-white/10 rounded-full mt-1">
                            <div
                              className="h-full bg-accent rounded-full"
                              style={{
                                // Unknown counts draw an empty bar, not NaN%.
                                width: `${bookedPercent(ev)}%`,
                              }}
                            />
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-white/40 uppercase">
                            Revenue
                          </div>
                          <div className="text-sm font-bold">
                            {ev.revenue != null ? (
                              <Money amount={ev.revenue} />
                            ) : (
                              "—"
                            )}
                          </div>
                        </div>
                        <div className="flex justify-end gap-2">
                          {/* Never seen before BUG-20 (no event was ever
                              "Ongoing"): it did nothing, and a stats button
                              that did nothing beside it is gone. */}
                          <button
                            aria-label="Edit event"
                            className="h-9 w-9 rounded-full bg-white/5 hover:bg-white hover:text-black flex items-center justify-center"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEdit?.(ev.id);
                            }}
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              edit
                            </span>
                          </button>
                        </div>
                      </div>
                    )}
                    {(venueNote ||
                      ev.status === "draft" ||
                      ev.status === "rejected") && (
                      <div className="mt-4 flex justify-between items-center gap-3 border-t border-white/5 pt-4">
                        {venueNote ? (
                          <div
                            className={`flex items-center gap-2 ${venueNote.className}`}
                          >
                            <span className="material-symbols-outlined text-[18px]">
                              warning
                            </span>
                            <span className="text-xs">{venueNote.text}</span>
                          </div>
                        ) : (
                          <span />
                        )}
                        {ev.status === "rejected" && (
                          <button
                            className="px-4 py-2 rounded-full border border-white/10 text-xs font-bold hover:bg-white hover:text-black"
                            onClick={(e) => {
                              e.stopPropagation();
                              onEdit?.(ev.id);
                            }}
                          >
                            Edit
                          </button>
                        )}
                        {ev.status === "draft" && (
                          <div className="flex items-center gap-2">
                            {confirmDeleteId === ev.id ? (
                              <>
                                <span className="text-xs text-white/50">
                                  Delete this draft?
                                </span>
                                <button
                                  className="px-3 py-1.5 rounded-full bg-red-500/20 border border-red-500/30 text-red-400 text-xs font-bold hover:bg-red-500 hover:text-white"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onDelete?.(ev.id);
                                    setConfirmDeleteId(null);
                                  }}
                                >
                                  Yes, delete
                                </button>
                                <button
                                  className="px-3 py-1.5 rounded-full border border-white/10 text-xs font-bold hover:bg-white/5"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(null);
                                  }}
                                >
                                  Cancel
                                </button>
                              </>
                            ) : (
                              <>
                                <button
                                  className="h-8 w-8 rounded-full border border-white/10 flex items-center justify-center text-white/40 hover:bg-red-500/20 hover:border-red-500/30 hover:text-red-400"
                                  title="Delete draft"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    setConfirmDeleteId(ev.id);
                                  }}
                                >
                                  <span className="material-symbols-outlined text-[16px]">
                                    delete
                                  </span>
                                </button>
                                <button
                                  className="px-4 py-2 rounded-full border border-white/10 text-xs font-bold hover:bg-white hover:text-black"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    onEdit?.(ev.id);
                                  }}
                                >
                                  Continue Editing
                                </button>
                              </>
                            )}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })
        ) : (
          <EmptyState type="events" href="/foxer/create-event" />
        )}
      </div>

      {onPageChange && page !== undefined && totalPages !== undefined && (
        <PaginationBar
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
        />
      )}
    </section>
  );
}
