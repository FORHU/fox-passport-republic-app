"use client";

import React from "react";
import Link from "next/link";
import { useHostData } from "@/features/dashboard/hooks/useHostData";
import {
  STATUS_TONE_CLASS,
  isWaiting,
  linesToSwap,
  packageStage,
  packageStandingFromTemplate,
  waitingLines,
  type PackageStanding,
  type StatusTone,
} from "@/shared/lib/packageStanding";

/** How many packages the card lists before "and N more". */
const SHOWN = 3;

interface WaitingRow {
  id: string;
  text: string;
  tone: StatusTone;
}

/** What one package is waiting on, as mobile's Home rows say it; null when nothing. */
export function waitingRow(
  id: string,
  name: string,
  p: PackageStanding,
): WaitingRow | null {
  if (!isWaiting(p)) return null;
  const swap = linesToSwap(p)[0];
  if (swap) {
    return {
      id,
      text: `${name}: replace ${swap.name || "a Supplier"}`,
      tone: swap.answer === "declined" ? "danger" : "warning",
    };
  }
  const waiting = waitingLines(p)[0];
  if (waiting) {
    return {
      id,
      text: `${name}: waiting for ${waiting.name || "a Supplier"}`,
      tone: "warning",
    };
  }
  switch (packageStage(p)) {
    case "ready":
      return {
        id,
        text: `${name} is ready to send for review`,
        tone: "success",
      };
    case "inReview":
      return { id, text: `${name}: waiting for the admin`, tone: "muted" };
    default:
      return null;
  }
}

/**
 * "Packages waiting" on the Creator Studio home (mobile#509 parity): each
 * package waiting on a Supplier or the admin, or ready to send. Hidden when
 * there is none. Reads its own page of up to 50 packages, since the home's
 * events list shows 5 at a time.
 */
export function PackagesWaitingCard({
  enabled = true,
  className = "",
}: {
  enabled?: boolean;
  className?: string;
}) {
  const { data } = useHostData("events", undefined, {
    page: 1,
    limit: 50,
    enabled,
  });

  const rows = (data ?? []).flatMap((raw) => {
    const t = raw as { id?: unknown; name?: unknown } | null;
    const standing = packageStandingFromTemplate(t);
    if (!t || !standing || t.id == null) return [];
    const name =
      typeof t.name === "string" && t.name.trim() ? t.name.trim() : "Untitled";
    const row = waitingRow(String(t.id), name, standing);
    return row ? [row] : [];
  });

  if (rows.length === 0) return null;
  const more = rows.length - SHOWN;

  return (
    <section
      aria-labelledby="packages-waiting"
      className={`rounded-3xl border border-white/10 bg-surface p-5 ${className}`}
    >
      <h2
        id="packages-waiting"
        className="text-lg font-display font-bold flex items-center gap-2"
      >
        <span className="material-symbols-outlined text-accent">
          pending_actions
        </span>
        Packages waiting
      </h2>
      <ul className="mt-3 divide-y divide-white/5">
        {rows.slice(0, SHOWN).map((row) => (
          <li key={row.id}>
            <Link
              href={`/creator-dashboard/events/${row.id}/status`}
              className="flex items-center justify-between gap-3 py-3 text-sm hover:text-white"
            >
              <span className={STATUS_TONE_CLASS[row.tone]}>{row.text}</span>
              <span
                className="material-symbols-outlined text-[18px] text-white/40"
                aria-hidden
              >
                chevron_right
              </span>
            </Link>
          </li>
        ))}
      </ul>
      {more > 0 && (
        <Link
          href="/creator-dashboard/events"
          className="mt-1 inline-block text-xs font-bold text-accent hover:underline"
        >
          {more === 1
            ? "and 1 more package is waiting"
            : `and ${more} more packages are waiting`}
        </Link>
      )}
    </section>
  );
}
