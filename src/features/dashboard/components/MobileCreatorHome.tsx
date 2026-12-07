"use client";

import React from "react";
import Link from "next/link";
import MobileCreatorBottomNav from "./MobileCreatorBottomNav";
import { DashboardHeader } from "./DashboardHeader";
import { useFoxerDashboard } from "@/features/dashboard/hooks/useFoxerDashboard";
import { useRoleAccess } from "@/shared/auth/useRoleAccess";
import { formatCurrency } from "@/shared/lib/currency";
import { CREATOR_DASHBOARD_BG } from "./dashboardBackground";
import { PackagesWaitingCard } from "./PackagesWaitingCard";

const STRIPE_BG = `repeating-linear-gradient(135deg,rgba(255,255,255,0.03) 0px,rgba(255,255,255,0.03) 1px,transparent 1px,transparent 12px)`;

interface MobileCreatorHomeProps {
  user: any;
  /** Composed in by the page; this feature cannot import another. */
  organizing?: React.ReactNode;
  /** Same reason: the real pending-requests data lives in `gamification`. */
  pendingRequests?: React.ReactNode;
  /** Same reason: the tour key lives in `app/creator-dashboard`. */
  tourButton?: React.ReactNode;
}

export default function MobileCreatorHome({
  user,
  organizing,
  pendingRequests,
  tourButton,
}: MobileCreatorHomeProps) {
  const firstName = user?.firstName || user?.name?.split(" ")[0] || "Creator";
  const {
    hasListings,
    canManageEvents,
    canManageVenues,
    canManageInventory,
    canManageServices,
  } = useRoleAccess();
  // Each shortcut only for the listing type this person can actually create —
  // the buttons used to show to everyone and did nothing.
  const quickActions = [
    canManageEvents && {
      icon: "add_circle",
      label: "New Event",
      color: "var(--accent-text)",
      href: "/foxer/create-event",
    },
    canManageVenues && {
      icon: "apartment",
      label: "Add Venue",
      color: "#C6C9FA",
      href: "/venue-foxer/create-venue",
    },
    canManageInventory && {
      icon: "inventory_2",
      label: "Add Gear",
      color: "#C6C9FA",
      href: "/foxer/create-listing?type=inventory",
    },
    canManageServices && {
      icon: "design_services",
      label: "Add Service",
      color: "var(--warning)",
      href: "/foxer/create-listing?type=service",
    },
  ].filter((a) => a !== false);
  // Was two permanently hardcoded tiles ("₱82k Revenue", "14 Bookings") shown
  // to every phone visitor regardless of role or account — found 25 Sep.
  const { stats, isLoading: statsLoading } = useFoxerDashboard();
  const kpiCards = [
    {
      label: "REVENUE",
      value: statsLoading ? "…" : formatCurrency(stats?.totalRevenue ?? 0),
      icon: "payments",
      iconColor: "#C4E85A",
      iconBg: "rgba(196,232,90,0.12)",
    },
    {
      label: "BOOKINGS",
      value: statsLoading ? "…" : String(stats?.totalBookings ?? 0),
      icon: "calendar_month",
      iconColor: "#B4B8F8",
      iconBg: "rgba(244,114,182,0.12)",
    },
  ];

  return (
    <div
      className="lg:hidden font-body antialiased"
      style={{
        background: CREATOR_DASHBOARD_BG,
        backgroundAttachment: "fixed",
        minHeight: "100svh",
        color: "var(--color-white)",
      }}
    >
      {/* Same DashboardHeader the desktop creator dashboard uses — MobileCreatorHome
          used to draw its own bespoke top bar here, which meant "Creator Studio"
          looked like a different app depending on screen size. Bottom nav comes
          from MobileCreatorBottomNav below instead, since it has a different tab
          set than DashboardHeader's own. */}
      <DashboardHeader hideMobileBottomNav />

      {/* Scrollable content */}
      {/* pt-32 from sm matches the desktop dashboard: DashboardHeader grows
          to sm:top-6 sm:h-18 there and would otherwise cover the greeting. */}
      <div className="px-5 pt-20 sm:pt-32 pb-28">
        {/* Greeting */}
        <div className="flex items-start justify-between gap-3 mb-6">
          <div className="min-w-0">
            <p
              style={{
                fontFamily: 'var(--font-display,"Space Grotesk",sans-serif)',
                fontSize: 26,
                fontWeight: 700,
                margin: "0 0 4px",
                lineHeight: 1.2,
              }}
            >
              Good morning,{" "}
              <span style={{ color: "var(--accent-text)" }}>{firstName}.</span>
            </p>
            <p
              style={{
                fontSize: 13,
                color:
                  "color-mix(in srgb, var(--color-white) 40%, transparent)",
                margin: 0,
              }}
            >
              Here&apos;s what&apos;s happening today.
            </p>
          </div>
          {tourButton && <div className="shrink-0 mt-1.5">{tourButton}</div>}
        </div>

        {organizing && <div style={{ marginBottom: 28 }}>{organizing}</div>}

        {canManageEvents && <PackagesWaitingCard className="mb-7" />}

        {/* KPI cards — real data (useFoxerDashboard), and only for someone
            with a listing of their own to measure. An Organizer or Investor
            supplies nothing, so there is nothing here for them to read. */}
        {hasListings && (
          <div
            data-tour="host-kpis"
            style={{ display: "flex", gap: 12, marginBottom: 28 }}
          >
            {kpiCards.map((kpi) => (
              <div
                key={kpi.label}
                style={{
                  flex: 1,
                  background:
                    "color-mix(in srgb, var(--color-white) 4%, transparent)",
                  border:
                    "1px solid color-mix(in srgb, var(--color-white) 7%, transparent)",
                  borderRadius: 18,
                  padding: "16px 14px",
                }}
              >
                <div
                  style={{
                    width: 32,
                    height: 32,
                    borderRadius: 10,
                    background: kpi.iconBg,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    marginBottom: 12,
                  }}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: 18, color: kpi.iconColor }}
                  >
                    {kpi.icon}
                  </span>
                </div>
                <p
                  style={{
                    fontFamily:
                      'var(--font-display,"Space Grotesk",sans-serif)',
                    fontSize: 22,
                    fontWeight: 700,
                    color: "var(--color-white)",
                    margin: "0 0 2px",
                  }}
                >
                  {kpi.value}
                </p>
                <p
                  style={{
                    fontSize: 10,
                    fontWeight: 700,
                    letterSpacing: "0.08em",
                    color:
                      "color-mix(in srgb, var(--color-white) 40%, transparent)",
                    margin: 0,
                  }}
                >
                  {kpi.label}
                </p>
              </div>
            ))}
          </div>
        )}

        <div data-tour="host-requests">{pendingRequests}</div>

        {/* Quick Actions */}
        {quickActions.length > 0 && (
          <div data-tour="host-create">
            <p
              style={{
                fontSize: 12,
                fontWeight: 700,
                letterSpacing: "0.1em",
                textTransform: "uppercase",
                color:
                  "color-mix(in srgb, var(--color-white) 40%, transparent)",
                margin: "0 0 14px",
              }}
            >
              Quick Actions
            </p>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 10,
              }}
            >
              {quickActions.map((action) => (
                <Link
                  key={action.label}
                  href={action.href}
                  style={{
                    background: `${STRIPE_BG}, color-mix(in srgb, var(--color-white) 3%, transparent)`,
                    border:
                      "1px solid color-mix(in srgb, var(--color-white) 7%, transparent)",
                    borderRadius: 16,
                    padding: "16px 14px",
                    display: "flex",
                    alignItems: "center",
                    gap: 10,
                    cursor: "pointer",
                    textAlign: "left",
                    textDecoration: "none",
                  }}
                >
                  <span
                    className="material-symbols-outlined"
                    style={{ fontSize: 20, color: action.color }}
                  >
                    {action.icon}
                  </span>
                  <span
                    style={{
                      fontSize: 13,
                      fontWeight: 600,
                      color: "var(--color-white)",
                    }}
                  >
                    {action.label}
                  </span>
                </Link>
              ))}
            </div>
          </div>
        )}
      </div>

      <MobileCreatorBottomNav />
    </div>
  );
}
