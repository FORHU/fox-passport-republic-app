"use client";

import React from "react";
import { KPI_DATA } from "@/features/dashboard/data/dashboardData";

import { Money } from "@/shared/components/ui/Money";

interface KPIStats {
  totalRevenue?: number;
  totalBookings?: number;
  /** Null while there are no reviews (api#985). */
  rating?: number | null;
}

interface KPICardsProps {
  stats?: KPIStats;
  isLoading?: boolean;
}

export function KPICards({ stats, isLoading }: KPICardsProps = {}) {
  const resolvedData = KPI_DATA.map((kpi) => {
    if (kpi.id === "earnings" && stats?.totalRevenue !== undefined) {
      const val = stats.totalRevenue;
      return {
        ...kpi,
        value: isLoading ? "…" : <Money amount={val} />,
        barWidth: val > 0 ? "60%" : "0%",
        trendType: val > 0 ? "up" : "flat",
      };
    }
    if (kpi.id === "guests" && stats?.totalBookings !== undefined) {
      const val = stats.totalBookings;
      return {
        ...kpi,
        value: isLoading ? "…" : String(val),
        barWidth: val > 0 ? "50%" : "0%",
        trendType: val > 0 ? "up" : "flat",
      };
    }
    if (kpi.id === "rating" && stats?.rating !== undefined) {
      return {
        ...kpi,
        value: isLoading ? "…" : stats.rating ? stats.rating.toFixed(1) : "—",
        isRating: !stats.rating,
      };
    }
    return kpi;
  });

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 lg:gap-6 mb-6 lg:mb-8">
      {resolvedData.map((kpi) => (
        <div
          key={kpi.id}
          className="bg-surface/80 backdrop-blur border border-white/5 rounded-2xl sm:rounded-3xl p-4 sm:p-5 lg:p-6 relative overflow-hidden group"
        >
          <div
            aria-hidden="true"
            className={`absolute top-3 right-3 sm:top-4 sm:right-4 h-9 w-9 sm:h-10 sm:w-10 rounded-xl flex items-center justify-center ${kpi.iconBg}`}
          >
            <span
              className={`material-symbols-outlined text-[20px] sm:text-[22px] ${kpi.iconColor}`}
            >
              {kpi.icon}
            </span>
          </div>
          <p className="text-white/50 text-xs sm:text-sm mb-1 pr-12">
            {kpi.label}
          </p>
          <h3 className="text-2xl sm:text-3xl font-display font-bold mb-2 sm:mb-3">
            {kpi.value}
          </h3>

          {kpi.isRating ? (
            <div className="flex items-center gap-1 text-xs text-white/30">
              <span className="material-symbols-outlined text-[16px]">
                star_border
              </span>
              <span>No reviews yet</span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2 text-[11px] sm:text-xs min-w-0">
              <span
                className={`${
                  kpi.trendType === "flat"
                    ? "bg-pink-500/20 text-pink-400"
                    : "bg-green-500/20 text-green-400"
                } px-2 py-1 rounded-md font-bold flex items-center gap-1`}
              >
                <span className="material-symbols-outlined text-[14px]">
                  {kpi.trendType === "flat" ? "trending_flat" : "trending_up"}
                </span>
                {kpi.trend}
              </span>
              <span className="text-white/40 truncate">{kpi.trendLabel}</span>
            </div>
          )}

          <div
            className={`absolute bottom-0 left-0 h-1 ${kpi.barColor}`}
            style={{
              width: kpi.barWidth,
              boxShadow: "none",
            }}
          />
        </div>
      ))}
    </div>
  );
}
