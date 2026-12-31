"use client";

import React from "react";
import { useAdminSection } from "@/features/admin/hooks/useAdminSection";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { hasPermission } from "@/shared/lib/permissions";
import {
  AdminKPISection,
  AdminChartsSection,
  AdminSubmissionsTable,
  AdminBookingsTable,
  AdminVenuesTable,
  AdminVenuesMap,
  AdminEventsTable,
  AdminCategoriesTable,
  AdminProviderSpecialtySuggestions,
  AdminCitizenTable,
  AdminAssetsTable,
  AdminServicesTable,
  AdminCancellationPolicies,
  AdminPlatformFeeConfigs,
  AdminPromotions,
  AdminDisputesPanel,
  AdminReviewPanel,
  AdminReportsPanel,
  AdminIdentityPanel,
  AdminPayoutsPanel,
  AdminChargebacksPanel,
  AdminAgreementsPanel,
} from "@/features/admin/components";
import { useAdminData } from "@/features/admin/hooks/useAdminData";
import { useAdminPendingVenues } from "@/features/admin/hooks/useAdminPendingVenues";
import type { CitizensPagination } from "@/features/admin/hooks/useAdminCitizens";
import AdminTokenLosses from "@/features/admin/components/AdminTokenLosses";
import AdminSupplierBalances from "@/features/admin/components/AdminSupplierBalances";
import AdminStripeCosts from "@/features/admin/components/AdminStripeCosts";
import { SettingsComingSoon } from "@/features/admin/components/SettingsComingSoon";
import { useAdminPendingAssets } from "@/features/admin/hooks/useAdminPendingAssets";
import { useAdminPendingServices } from "@/features/admin/hooks/useAdminPendingServices";

interface Props {
  stats: any;
  venues: any[];
  events: any[];
  categories: any[];
  citizens: any[];
  citizensPagination?: CitizensPagination;
  assets: any[];
  services: any[];
  bookings: {
    serviceBookings: any[];
    assetBookings: any[];
    eventBookings: any[];
  };
}

export const AdminContent: React.FC<Props> = ({
  stats,
  venues: initialVenues,
  events: initialEvents,
  categories: initialCategories,
  citizens: initialCitizens,
  citizensPagination: initialCitizensPagination,
  assets: initialAssets,
  services: initialServices,
  bookings: initialBookings,
}) => {
  // The section comes from the URL (`/admin/[section]`); this component lives
  // in the console layout, so it stays mounted while the section changes.
  const activeTab = useAdminSection();
  const user = useAuthStore((s) => s.user);

  // Only the active tab is rendered, so only the active tab fetches. Every one
  // of these polls on an interval; left ungated they all ran at once, so the
  // admin page issued ten requests every five seconds for data that was, at
  // best, one tab's worth of use. The server-rendered initialData still
  // populates each cache entry, so switching tabs paints immediately.
  const { data: venues, isLoading: loadingVenues } = useAdminData(
    "venues",
    initialVenues,
    activeTab === "venues" || activeTab === "map",
  );
  const { data: services, isLoading: loadingServices } = useAdminData(
    "services",
    initialServices,
    activeTab === "services",
  );
  const { data: assets, isLoading: loadingAssets } = useAdminData(
    "assets",
    initialAssets,
    activeTab === "assets",
  );
  const { data: events, isLoading: loadingEvents } = useAdminData(
    "events",
    initialEvents,
    activeTab === "events",
  );
  const { data: categories, isLoading: loadingCategories } = useAdminData(
    "categories",
    initialCategories,
    activeTab === "categories",
  );
  const { data: adminStats } = useAdminData(
    "stats",
    stats,
    activeTab === "dashboard",
  );
  const { data: adminBookings } = useAdminData(
    "bookings",
    initialBookings,
    activeTab === "bookings",
  );
  const { venues: pendingVenues, isLoading: loadingPendingVenues } =
    useAdminPendingVenues();
  const { assets: pendingAssets, isLoading: loadingPendingAssets } =
    useAdminPendingAssets();
  const { services: pendingServices, isLoading: loadingPendingServices } =
    useAdminPendingServices();
  return (
    <div className="p-4 sm:p-6 lg:p-8 space-y-6 lg:space-y-8">
      {activeTab === "dashboard" && (
        <>
          <AdminKPISection stats={adminStats} />
          <AdminChartsSection
            bookingsByDay={adminStats?.bookingsByDay ?? [0, 0, 0, 0, 0, 0, 0]}
            categoryStats={adminStats?.categoryStats ?? []}
          />
          {/* Role applications: the API's list and review routes need
              roles:manage, which the admin secretary lacks — rendered for
              them, it failed with a toast on every load. */}
          {hasPermission(user, "roles:manage") && <AdminSubmissionsTable />}

          <div className="space-y-6">
            <h2 className="text-xl font-display font-bold text-white">
              Pending Listings
            </h2>
            <AdminVenuesTable
              venues={pendingVenues}
              isLoading={loadingPendingVenues}
            />
            <AdminAssetsTable
              assets={pendingAssets}
              isLoading={loadingPendingAssets}
            />
            <AdminServicesTable
              services={pendingServices}
              isLoading={loadingPendingServices}
            />
          </div>
        </>
      )}

      {activeTab === "bookings" && (
        <AdminBookingsTable
          serviceBookings={adminBookings?.serviceBookings || []}
          assetBookings={adminBookings?.assetBookings || []}
          eventBookings={adminBookings?.eventBookings || []}
        />
      )}

      {activeTab === "citizens" && (
        <AdminCitizenTable
          initialCitizens={initialCitizens}
          initialPagination={initialCitizensPagination}
        />
      )}

      {activeTab === "events" && (
        <AdminEventsTable events={events} isLoading={loadingEvents} />
      )}

      {activeTab === "needs-review" && <AdminReviewPanel />}

      {activeTab === "categories" && (
        <AdminCategoriesTable
          categories={categories}
          isLoading={loadingCategories}
        />
      )}

      {activeTab === "provider-specialties" && (
        <AdminProviderSpecialtySuggestions />
      )}

      {activeTab === "venues" && (
        <AdminVenuesTable venues={venues} isLoading={loadingVenues} />
      )}

      {activeTab === "map" && (
        <AdminVenuesMap venues={venues} isLoading={loadingVenues} />
      )}

      {activeTab === "assets" && (
        <AdminAssetsTable assets={assets} isLoading={loadingAssets} />
      )}

      {activeTab === "services" && (
        <AdminServicesTable services={services} isLoading={loadingServices} />
      )}

      {activeTab === "disputes" && <AdminDisputesPanel />}

      {activeTab === "chargebacks" && (
        <>
          <AdminChargebacksPanel />
          {hasPermission(user, "payments:read:all") && <AdminTokenLosses />}
        </>
      )}

      {activeTab === "payouts" && (
        <>
          <AdminPayoutsPanel />
          <AdminSupplierBalances />
          <AdminStripeCosts />
        </>
      )}

      {activeTab === "reports" && <AdminReportsPanel />}

      {activeTab === "identity" && <AdminIdentityPanel />}

      {activeTab === "policies" && <AdminCancellationPolicies />}

      {activeTab === "platform-fees" && <AdminPlatformFeeConfigs />}

      {activeTab === "agreements" && <AdminAgreementsPanel />}

      {activeTab === "promotions" && <AdminPromotions />}

      {activeTab === "settings" && <SettingsComingSoon />}
    </div>
  );
};
