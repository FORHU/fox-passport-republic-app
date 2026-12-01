"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { useServiceAvailability } from "@/shared/hooks/useAvailability";
import AvailabilityCalendar from "@/shared/components/ui/AvailabilityCalendar";

const noop = () => {};
const NO_DATES: string[] = [];

/**
 * A Provider's own read on their service's calendar — the
 * same booked-days data the citizen's booking page shows, reused here
 * read-only (nothing is ever "selected"). Booked days are red; days the
 * Provider marked themselves off are gray. Days off are set for the person,
 * not per service, on the creator calendar.
 */
export function ServiceAvailabilitySection({
  serviceId,
}: {
  serviceId: string;
}) {
  const {
    data,
    isPending: loading,
    isError,
  } = useServiceAvailability(serviceId);
  const bookedDates = data?.bookedDates ?? NO_DATES;
  const offDates = data?.blockedDates ?? NO_DATES;

  useEffect(() => {
    if (isError) toast.error("Could not load this service's calendar.");
  }, [isError]);

  return (
    <div className="rounded-[2rem] border-2 border-dashed border-white/10 bg-surface/30 p-8">
      <div className="mb-6">
        <h3 className="text-lg font-bold text-white flex items-center gap-2">
          <span className="material-symbols-outlined text-accent">
            event_available
          </span>
          Availability
        </h3>
        <p className="text-xs text-text-muted">
          Days you&apos;re already booked — on this or any of your other services,
          since you can only be in one place a day — and your days off. Updates
          automatically as bookings come in.{" "}
          <Link
            href="/creator-dashboard/calendar"
            className="text-accent hover:underline"
          >
            Manage days off
          </Link>
        </p>
      </div>

      {loading ? (
        <div className="flex items-center justify-center h-40 text-text-muted text-sm">
          Loading…
        </div>
      ) : (
        <AvailabilityCalendar
          mode="multi"
          values={[]}
          onChange={noop}
          bookedDates={bookedDates}
          offDates={offDates}
          accent="orange"
        />
      )}
    </div>
  );
}

export default ServiceAvailabilitySection;
