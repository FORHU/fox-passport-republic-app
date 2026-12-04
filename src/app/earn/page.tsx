import type { Metadata } from "next";
import LandingHeader from "@/features/landing/components/sections/LandingHeader";
import JourneyFooter from "@/features/landing/journey/JourneyFooter";
import BusinessLanding from "@/features/landing/business/BusinessLanding";

// Public on purpose, like /earn/<role>: /earn is not in proxy.ts's PROTECTED_ROUTES.
export const metadata: Metadata = {
  title: "FoxPassport for event businesses",
  description:
    "List your venue, gear or services once. Event Foxers bundle you into complete event packages, so you get booked for the whole night. Free to list.",
  alternates: { canonical: "/earn" },
};

export default function EarnPage() {
  return (
    <div className="min-h-screen bg-canvas text-white antialiased selection:bg-accent selection:text-black [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-[color:var(--accent-text)] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[color:var(--accent-text)] [&_summary:focus-visible]:outline-2 [&_summary:focus-visible]:outline-offset-2 [&_summary:focus-visible]:outline-[color:var(--accent-text)]">
      <LandingHeader />
      <main className="pt-12">
        <BusinessLanding />
      </main>
      <JourneyFooter />
    </div>
  );
}
