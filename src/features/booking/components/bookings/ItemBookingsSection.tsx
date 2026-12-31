"use client";

import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  fetchMyItemBookings,
  type ItemBooking,
} from "@/features/booking/api/itemBookings";
import { pollWhileVisible } from "@/shared/lib/realtime";
import { dateParts, dateRange, isPastDueUnpaid } from "./statusInk";
import { Arrow, SectionHead, StatusTag } from "./sheet";

const BUTTON =
  "group inline-flex min-h-11 items-center justify-center gap-2 rounded-full border border-white/30 px-5 text-sm font-bold text-white transition-colors hover:bg-white/6";

const OVER = new Set(["completed", "cancelled"]);
const at = (b: ItemBooking) => new Date(b.startAt).getTime();

/**
 * By status, not by date: one whose day has passed still waits for the
 * customer to confirm it. A checkout that was left and expired is no booking
 * to them, so it is in neither.
 */
export function splitItems(bookings: ItemBooking[]) {
  return {
    current: bookings
      .filter((b) => !OVER.has(b.status) && !isPastDueUnpaid(b))
      .sort((a, b) => at(a) - at(b)),
    past: bookings
      .filter((b) => OVER.has(b.status) && b.paid)
      .sort((a, b) => at(b) - at(a)),
  };
}

/**
 * The gear and services this person booked. They are not in the list of event
 * and venue bookings, and their page is where they are cancelled. Nothing while
 * there are none.
 */
export function ItemBookingsSection({
  userId,
}: {
  userId: string | undefined;
}) {
  const [showPast, setShowPast] = useState(false);
  const query = useQuery({
    queryKey: ["user-bookings", "items", userId],
    queryFn: () => fetchMyItemBookings(userId as string),
    enabled: Boolean(userId),
    refetchInterval: pollWhileVisible,
  });

  if (query.isError && !query.data) {
    return (
      <section aria-labelledby="item-bookings-title">
        <SectionHead id="item-bookings-title" title="Gear and services" />
        <p role="alert" className="text-sm text-white/70">
          Couldn&apos;t load your gear and service bookings.{" "}
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
          >
            Try again
          </button>
        </p>
      </section>
    );
  }

  const { current, past } = splitItems(query.data ?? []);
  if (current.length === 0 && past.length === 0) return null;

  return (
    <section aria-labelledby="item-bookings-title">
      <SectionHead
        id="item-bookings-title"
        title="Gear and services"
        count={current.length}
        note={current.length > 0 ? "Soonest first." : undefined}
      />
      {current.length > 0 ? (
        <Rows bookings={current} />
      ) : (
        <p className="border-b border-white/15 py-5 text-sm text-white/60">
          Nothing coming up.
        </p>
      )}
      {past.length > 0 && (
        <>
          <button
            type="button"
            aria-expanded={showPast}
            onClick={() => setShowPast((v) => !v)}
            className={`${BUTTON} mt-5`}
          >
            {showPast ? "Hide past" : `Show past (${past.length})`}
          </button>
          {showPast && <Rows bookings={past} />}
        </>
      )}
    </section>
  );
}

function Rows({ bookings }: { bookings: ItemBooking[] }) {
  return (
    <ul>
      {bookings.map((b) => {
        const { day, month, weekday } = dateParts(b);
        const href = `/booking/fulfillment/${b.type}/${b.id}`;
        return (
          <li
            key={b.id}
            className="grid grid-cols-[3.5rem_1fr] gap-x-4 gap-y-4 border-b border-white/15 py-5 sm:grid-cols-[4.5rem_1fr_auto] sm:items-center sm:gap-x-6"
          >
            <p className="sm:self-start">
              <span className="block text-xs font-semibold text-white/55">
                {weekday}
              </span>
              <span className="font-landing-mono block text-3xl leading-tight font-bold text-white tabular-nums">
                {day}
              </span>
              <span className="block text-xs font-semibold text-white/55">
                {month}
              </span>
            </p>
            <div className="min-w-0">
              <h3 className="text-lg leading-snug font-bold break-words text-white">
                {b.name}
              </h3>
              <p className="mt-1 mb-3 text-sm text-white/70">
                {b.type === "asset" ? "Gear" : "Service"} · {dateRange(b)}
                {b.status === "pending" && !b.paid && " · Not paid"}
              </p>
              <StatusTag booking={b} />
            </div>
            <Link
              href={href}
              aria-label={`View booking: ${b.name}`}
              className={`${BUTTON} col-span-2 justify-self-start sm:col-span-1`}
            >
              View booking
              <Arrow className="group-hover:translate-x-0.5" />
            </Link>
          </li>
        );
      })}
    </ul>
  );
}
