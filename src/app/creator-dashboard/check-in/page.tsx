export const dynamic = "force-dynamic";

import React from "react";
import { requireAuth } from "@/shared/lib/server/auth";
import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import QRScannerClient from "../_components/QRScannerClient";

export default async function CheckInPage() {
  // Signed in is enough to open the scanner. Whether a given ticket may be
  // checked in is decided per Event by the API: the Event Owner, their
  // Organizers and Check-in Helpers, and the Venue's staff on the day, none
  // of whom hold a global `booking:check-in`. Requiring it here turned every
  // helper away from the page they were sent to.
  await requireAuth();

  return (
    <div
      className="bg-canvas text-white min-h-screen font-body antialiased"
      style={{
        background:
          "radial-gradient(circle at 15% 50%, rgba(92,98,214,0.15) 0%, transparent 40%), radial-gradient(circle at 85% 30%, rgba(92,98,214,0.1) 0%, transparent 40%), radial-gradient(circle at 50% 0%, rgba(196,232,90,0.05) 0%, transparent 50%), var(--canvas)",
        backgroundAttachment: "fixed",
      }}
    >
      <DashboardHeader />

      <main className="pt-32 pb-28 sm:pb-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mb-8">
            <div className="text-2xl font-display font-bold flex items-center gap-2 mb-2">
              <span className="material-symbols-outlined text-accent">
                qr_code_scanner
              </span>
              Event Check-In
            </div>
            <p className="text-sm text-white/50">
              Scan the personal QR a guest shows in their FoxPassport app (My
              QR) to check them in.
            </p>
          </div>

          <QRScannerClient />
        </div>
      </main>
    </div>
  );
}
