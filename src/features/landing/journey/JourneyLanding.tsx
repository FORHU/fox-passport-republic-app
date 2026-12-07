"use client";

import LandingHeader from "@/features/landing/components/sections/LandingHeader";
import JourneyHero from "./JourneyHero";
import JourneyFooter from "./JourneyFooter";
import { ClosingCta } from "./sections";
import { EventGrid, EventTypes } from "./booking";
import {
  BusinessTeaser,
  CityIndex,
  Comparison,
  Faq,
  HowItWorks,
  ProofStrip,
  Trust,
} from "./home-sections";

/**
 * The public landing page (signed-in visitors are redirected into the app
 * from "/", see shared/lib/server/home-redirect.ts). Under the hero it answers
 * a first-time booker in order: what's here (proof strip), what can I book
 * (kinds of event, cities, events as plan sheets), how it works (three steps
 * and the floor plan of a night), why trust it, and how to start. Event
 * businesses are sent to their own page, /earn.
 */
export default function JourneyLanding() {
  return (
    <div className="bg-canvas text-white antialiased selection:bg-accent selection:text-black [&_a:focus-visible]:outline-2 [&_a:focus-visible]:outline-offset-2 [&_a:focus-visible]:outline-[color:var(--accent-text)] [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-offset-2 [&_button:focus-visible]:outline-[color:var(--accent-text)] [&_select:focus-visible]:outline-2 [&_select:focus-visible]:outline-offset-2 [&_select:focus-visible]:outline-[color:var(--accent-text)] [&_summary:focus-visible]:outline-2 [&_summary:focus-visible]:outline-offset-2 [&_summary:focus-visible]:outline-[color:var(--accent-text)]">
      <LandingHeader />
      <main>
        <JourneyHero />
        <ProofStrip />
        <EventTypes />
        <CityIndex />
        <EventGrid />
        <HowItWorks />
        <Comparison />
        <Trust />
        <BusinessTeaser />
        <Faq />
        <ClosingCta />
      </main>
      <JourneyFooter />
    </div>
  );
}
