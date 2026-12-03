import type { Metadata } from "next";
import LandingHeader from "@/features/landing/components/sections/LandingHeader";
import JourneyFooter from "@/features/landing/journey/JourneyFooter";
import HowItWorksLanding from "@/features/landing/how/HowItWorksLanding";

// Public, like / and /earn: /how-it-works is not in proxy.ts's PROTECTED_ROUTES.
export const metadata: Metadata = {
  title: "How FoxPassport works",
  description:
    "Find a ready-made event package, make it yours, book it in one payment and show your QR code at the door. Every step of booking a night, anywhere.",
  alternates: { canonical: "/how-it-works" },
};

export default function HowItWorksPage() {
  return (
    <div className="min-h-screen bg-canvas text-white antialiased selection:bg-accent selection:text-black [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-[color:var(--accent-text)] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[color:var(--accent-text)] [&_summary:focus-visible]:outline-2 [&_summary:focus-visible]:outline-offset-2 [&_summary:focus-visible]:outline-[color:var(--accent-text)]">
      <LandingHeader />
      <main className="pt-12">
        <HowItWorksLanding />
      </main>
      <JourneyFooter />
    </div>
  );
}
