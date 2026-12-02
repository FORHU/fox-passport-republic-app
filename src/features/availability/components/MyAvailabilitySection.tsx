"use client";

import React, { useMemo } from "react";
import { toast } from "sonner";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { hasPermission } from "@/shared/lib/permissions";
import { useFoxerUnavailableDates } from "@/shared/hooks/useAvailability";
import { BlockRangeForm } from "@/shared/components/calendar/BlockRangeForm";
import { useMyUnavailability } from "@/features/availability/hooks/useMyUnavailability";
import type { BlockedRange } from "@/features/availability/api/unavailability";

function apiMessage(error: unknown, fallback: string): string {
  return (
    (error as { response?: { data?: { message?: string } } })?.response?.data
      ?.message ?? fallback
  );
}

const formatDay = (key: string) =>
  new Date(`${key}T00:00:00`).toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

function formatRange(r: BlockedRange) {
  return r.startDate === r.endDate
    ? formatDay(r.startDate)
    : `${formatDay(r.startDate)} – ${formatDay(r.endDate)}`;
}

/**
 * A Provider or Event Foxer's days off, as a person: blocked days close every
 * service, package and Match request of theirs, and clients see them as
 * unavailable on the booking calendars. A day they're already booked can't
 * be blocked — the booking has to be cancelled or moved first.
 */
export function MyAvailabilitySection() {
  const user = useAuthStore((s) => s.user);
  const allowed = hasPermission(user, "calendar:self");
  const { data: ranges = [], isLoading, block, unblock } =
    useMyUnavailability(allowed);
  const { data: unavailable, isLoading: unavailableLoading } =
    useFoxerUnavailableDates(allowed ? user?.id : undefined);

  // What a client sees as unavailable, less my own blocks: the days I'm
  // booked. Those can't be blocked over.
  const bookedDays = useMemo(() => {
    const blocked = new Set<string>();
    for (const r of ranges) {
      const cursor = new Date(`${r.startDate}T00:00:00Z`);
      const last = new Date(`${r.endDate}T00:00:00Z`);
      while (cursor <= last) {
        blocked.add(cursor.toISOString().slice(0, 10));
        cursor.setUTCDate(cursor.getUTCDate() + 1);
      }
    }
    return new Set((unavailable?.dates ?? []).filter((d) => !blocked.has(d)));
  }, [ranges, unavailable]);

  if (!allowed) return null;

  const onBlock = async (startDate: string, endDate: string, reason?: string) => {
    try {
      await block.mutateAsync({ startDate, endDate, reason });
      toast.success(
        startDate === endDate ? "Day blocked" : "Days blocked",
      );
    } catch (error) {
      toast.error(apiMessage(error, "Could not block those days."));
      throw error;
    }
  };

  const onUnblock = async (id: string) => {
    try {
      await unblock.mutateAsync(id);
      toast.success("Unblocked");
    } catch (error) {
      toast.error(apiMessage(error, "Could not unblock those days."));
    }
  };

  return (
    <section
      aria-labelledby="my-availability-heading"
      className="rounded-[2rem] border-2 border-dashed border-white/10 bg-surface/30 p-6 sm:p-8 mb-8"
    >
      <div className="mb-5">
        <h2
          id="my-availability-heading"
          className="text-lg font-bold text-white flex items-center gap-2"
        >
          <span className="material-symbols-outlined text-accent">
            event_busy
          </span>
          Days off
        </h2>
        <p className="text-xs text-text-muted mt-1">
          Block a day or a whole week you can&apos;t take bookings. Clients see
          those days as unavailable on all your services and packages. Days
          you&apos;re already booked can&apos;t be blocked.
        </p>
      </div>

      <BlockRangeForm
        onBlock={onBlock}
        disabledDates={bookedDays}
        loading={isLoading || unavailableLoading}
        withReason
      />

      <div className="mt-6">
        <h3 className="text-xs uppercase tracking-widest text-white/40 font-bold mb-2">
          Blocked
        </h3>
        {ranges.length === 0 ? (
          <p className="text-sm text-white/40">
            {isLoading ? "Loading…" : "No days blocked."}
          </p>
        ) : (
          <ul className="space-y-2">
            {ranges.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-2.5"
              >
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-white/80">
                    {formatRange(r)}
                  </p>
                  {r.reason && (
                    <p className="text-xs text-white/40 truncate">{r.reason}</p>
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => onUnblock(r.id)}
                  disabled={unblock.isPending}
                  aria-label={`Unblock ${formatRange(r)}`}
                  className="shrink-0 text-xs font-bold text-white/60 hover:text-white px-3 py-1.5 rounded-full border border-white/10 hover:bg-white/10 disabled:opacity-40"
                >
                  Unblock
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </section>
  );
}

export default MyAvailabilitySection;
