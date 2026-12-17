"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { VenueItem } from "@/features/dashboard/data/dashboardData";
import { StatusBadge } from "./StatusBadge";
import { EmptyState } from "./EmptyState";
import { PaginationBar } from "./PaginationBar";
import { Money } from "@/shared/components/ui/Money";
import { assetUrl } from "@/shared/lib/assets";
import { RejectionNote } from "./RejectionNote";

interface VenuesSectionProps {
  venues: VenueItem[];
  onStatusChange: (id: number | string, status: string) => void;
  showViewAllLink?: boolean;
  showHeading?: boolean;
  viewAllHref?: string;
  onEdit?: (id: number | string) => void;
  /** Opens the venue's own (read-only) page — used instead of `onEdit` for
   * a live venue, so clicking into it doesn't drop the host straight into
   * the builder with a resubmission prompt. Falls back to `onEdit` if not
   * given. */
  onView?: (id: number | string) => void;
  page?: number;
  totalPages?: number;
  onPageChange?: (page: number) => void;
}

export function VenuesSection({
  venues,
  onStatusChange,
  showViewAllLink = true,
  showHeading = true,
  viewAllHref = "/creator-dashboard/venues",
  onEdit,
  onView,
  page,
  totalPages,
  onPageChange,
}: VenuesSectionProps) {
  return (
    <section id="venues">
      {showHeading && (
        <div className="flex justify-between items-center mb-6">
          <h2 className="text-2xl font-display font-bold flex items-center gap-2">
            <span className="material-symbols-outlined text-pink-500">
              apartment
            </span>
            My Venues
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
      )}
      <div className="space-y-4">
        {venues.length > 0 ? (
          venues.map((vn) => {
            const statusLower = (vn.status || "").toLowerCase();
            const isLive = ["published", "available"].includes(statusLower);
            const isPending = statusLower === "pending";
            const isRejected = statusLower === "rejected";
            const isArchived = statusLower === "archived";
            // A live venue already has something to look at — clicking in
            // opens that (read-only) instead of dropping straight into the
            // builder, which used to prompt "Submit for Review" on a venue
            // that's already approved. A draft/pending one has nothing to
            // view yet, so clicking it still goes straight to editing.
            const primaryAction = isLive ? (onView ?? onEdit) : onEdit;
            return (
            <div
              key={vn.id}
              className={`bg-surface/60 backdrop-blur border border-white/5 p-5 rounded-3xl hover:bg-white/5 transition-all group ${primaryAction ? "cursor-pointer" : ""}`}
              onClick={() => primaryAction?.(vn.id)}
              role={primaryAction ? "button" : undefined}
              tabIndex={primaryAction ? 0 : undefined}
              onKeyDown={(e) => {
                if (!primaryAction) return;
                if (e.key === "Enter" || e.key === " ") primaryAction(vn.id);
              }}
            >
              <div className="flex flex-col sm:flex-row gap-5">
                <div className="relative w-full sm:w-36 aspect-video sm:aspect-square rounded-2xl overflow-hidden shrink-0">
                  <Image
                    fill
                    src={vn.img || assetUrl("herobackground.jpg")}
                    alt=""
                    className="object-cover group-hover:scale-110 transition-transform duration-700"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src =
                        assetUrl("herobackground.jpg");
                    }}
                  />
                  <div className="absolute top-2 left-2 bg-black/70 backdrop-blur px-2 py-1 rounded text-[10px] font-bold uppercase">
                    {vn.type}
                  </div>
                </div>
                <div className="flex-1 flex flex-col justify-between">
                  <div className="flex justify-between items-start">
                    <div>
                      <h3 className="text-xl font-bold mb-2">{vn.title}</h3>
                      <div className="flex items-center gap-4 text-sm text-white/50">
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[16px]">
                            location_on
                          </span>
                          {vn.loc}
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="material-symbols-outlined text-[16px]">
                            groups
                          </span>
                          {vn.cap}
                        </span>
                      </div>
                    </div>
                    <StatusBadge
                      currentStatus={vn.status}
                      type="venue"
                      onStatusChange={(s) => onStatusChange(vn.id, s)}
                    />
                  </div>
                  <RejectionNote
                    status={vn.status}
                    reason={vn.rejectionReason}
                    className="mt-2"
                  />
                  {isLive ? (
                    <div className="mt-4 grid grid-cols-3 gap-4 border-t border-white/5 pt-4">
                      <div>
                        <div className="text-[10px] text-white/40 uppercase">
                          Bookings
                        </div>
                        <div className="text-sm font-bold">{vn.bookings}</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-white/40 uppercase">
                          Revenue
                        </div>
                        <div className="text-sm font-bold">
                          {vn.revenue != null ? (
                            <Money amount={vn.revenue} />
                          ) : (
                            "—"
                          )}
                        </div>
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          title="Edit details"
                          className="h-9 w-9 rounded-full bg-white/5 hover:bg-white hover:text-black flex items-center justify-center"
                          onClick={(e) => {
                            e.stopPropagation();
                            onEdit?.(vn.id);
                          }}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            edit
                          </span>
                        </button>
                        <button
                          className="h-9 w-9 rounded-full bg-white/5 hover:bg-accent hover:text-black flex items-center justify-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <span className="material-symbols-outlined text-[18px]">
                            bar_chart
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-4 flex justify-between items-center border-t border-white/5 pt-4">
                      <div
                        className={`flex items-center gap-2 ${
                          isPending
                            ? "text-yellow-400"
                            : isRejected
                              ? "text-red-400"
                              : isArchived
                                ? "text-white/40"
                                : "text-yellow-400"
                        }`}
                      >
                        <span className="material-symbols-outlined text-[18px]">
                          {isPending
                            ? "policy"
                            : isRejected
                              ? "cancel"
                              : isArchived
                                ? "inventory_2"
                                : "edit_square"}
                        </span>
                        <span className="text-xs">
                          {isPending
                            ? "Pending Admin Review"
                            : isRejected
                              ? "Rejected — edit and resubmit"
                              : isArchived
                                ? "Archived"
                                : "Draft / Work in Progress"}
                        </span>
                      </div>
                      <button
                        className="px-4 py-2 rounded-full bg-white/10 text-xs font-bold hover:bg-white hover:text-black"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (!isPending) onEdit?.(vn.id);
                        }}
                      >
                        {isPending ? "Contact Support" : "Continue Editing"}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
            );
          })
        ) : (
          <EmptyState type="venues" href="/venue-foxer/create-venue" />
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
