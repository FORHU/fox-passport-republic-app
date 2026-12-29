"use client";

import { useMemo } from "react";
import Link from "next/link";
import { Arrow } from "./Arrow";
import { CountUp, Reveal } from "./motion";
import { SheetHead } from "./booking";
import {
  buildEventLocations,
  topCities,
  useEvents,
  useFoxerTotal,
  useVenueCount,
  useVenues,
  type CityEntry,
} from "./data";

// ---------------------------------------------------------------------------
// The home page's booker sections, between the hero and the closing call to
// action. Everything a number or a place says comes from live listings,
// worldwide; a block that would need a fact we can't back stays out.
// ---------------------------------------------------------------------------

const MONO =
  "font-landing-mono text-xs font-bold uppercase tracking-[0.12em] text-white/70";

/** The events sample the hero already loads (prefetched on the server). */
const SAMPLE = 300;

/** Live cities, from the same events and venues the globe pins. */
function useCities(max = 6): CityEntry[] {
  const events = useEvents(SAMPLE);
  const venues = useVenues(80);
  return useMemo(
    () => topCities(buildEventLocations(events, venues), max),
    [events, venues, max],
  );
}

// ---------------------------------------------------------------------------
// Proof strip
// ---------------------------------------------------------------------------

function Stat({
  value,
  label,
  more,
}: {
  value: number;
  label: string;
  more?: boolean;
}) {
  return (
    <div>
      <p className="font-landing-display text-4xl leading-none text-white tabular-nums">
        <CountUp to={value} />
        {more && "+"}
      </p>
      <p className={`mt-2 ${MONO}`}>{label}</p>
    </div>
  );
}

/**
 * What is on FoxPassport right now. A count of zero, or one still loading,
 * is left out rather than shown as nothing.
 */
export function ProofStrip() {
  const events = useEvents(SAMPLE);
  const venues = useVenueCount();
  const foxers = useFoxerTotal();
  const cities = useCities(Number.MAX_SAFE_INTEGER);
  const countries = new Set(
    cities.map((c) => c.country?.trim().toLowerCase()).filter(Boolean),
  ).size;

  const stats = [
    // The sample is capped, so a full sample reads "300+", never a false total.
    {
      value: events.length,
      label: "Ready-made packages",
      more: events.length >= SAMPLE,
    },
    { value: venues ?? 0, label: "Venues on the map" },
    { value: cities.length, label: cities.length === 1 ? "City" : "Cities" },
    { value: countries, label: countries === 1 ? "Country" : "Countries" },
    { value: foxers, label: "Verified Foxers" },
  ].filter((s) => s.value > 0);

  if (stats.length === 0) return null;
  return (
    <section
      aria-label="FoxPassport in numbers"
      className="border-y border-white/15 px-5 sm:px-10"
    >
      <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-8 py-8">
        {stats.map((s) => (
          <Stat key={s.label} {...s} />
        ))}
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Browse by city
// ---------------------------------------------------------------------------

/** The busiest cities, wherever they are. Hidden until there are any. */
export function CityIndex() {
  const cities = useCities(6);
  if (cities.length === 0) return null;
  return (
    <section className="px-5 pb-24 sm:px-10 sm:pb-32">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <SheetHead
            title="Where is it happening?"
            line="The cities with the most packages open to book right now. Search any other city from the top of the page."
          />
        </Reveal>
        <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {cities.map((c) => {
            const q = new URLSearchParams({ city: c.city, label: c.city });
            return (
              <li key={`${c.city}|${c.country ?? ""}`}>
                <Link
                  href={`/packages?${q}`}
                  className="group flex min-h-20 items-center justify-between gap-4 rounded-2xl border border-white/15 bg-surface px-5 py-4 transition-colors hover:border-(--accent-text)"
                >
                  <span className="min-w-0">
                    <span className="block truncate font-landing-display text-2xl leading-none text-white group-hover:text-(--accent-text)">
                      {c.city}
                    </span>
                    {c.country && (
                      <span className={`mt-1 block truncate ${MONO}`}>
                        {c.country}
                      </span>
                    )}
                  </span>
                  <span className={`shrink-0 ${MONO}`}>
                    {c.count} {c.count === 1 ? "package" : "packages"}
                  </span>
                </Link>
              </li>
            );
          })}
        </ul>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// How it works
// ---------------------------------------------------------------------------

const STEPS = [
  {
    title: "Pick a package",
    line: "Browse complete events and see their prices. No account needed.",
  },
  {
    title: "Make it yours",
    line: "Customize what's in it, or message the Event Foxer who built it for a custom build.",
  },
  {
    title: "Book and show up",
    line: "Book the whole night in one go, then show your QR code at the door. Every event adds a stamp to your FoxPassport.",
  },
];

/**
 * Three steps to a booked night, short. Every step in detail, the floor plan
 * of what's in a package and how prices work live on /how-it-works.
 */
export function HowItWorks() {
  return (
    <section
      id="how-it-works"
      className="scroll-mt-24 px-5 py-16 sm:px-10 sm:py-24"
    >
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <SheetHead
            title={
              <>
                Three steps to your{" "}
                <span className="text-(--accent-text)">night</span>.
              </>
            }
            line="From browsing to the door, with one booking and one Event Foxer in charge."
          />
        </Reveal>
        <ol className="grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li
              key={s.title}
              className="rounded-2xl border border-white/15 bg-surface p-6"
            >
              <p className="font-landing-mono text-sm font-bold tracking-[0.16em] text-(--accent-text)">
                {String(i + 1).padStart(2, "0")}
              </p>
              <h3 className="mt-3 font-landing-display text-2xl text-white">
                {s.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                {s.line}
              </p>
            </li>
          ))}
        </ol>
        <Link
          href="/how-it-works"
          className="group mt-8 inline-flex items-center gap-3 rounded-full border border-white/30 px-6 py-3 text-sm font-extrabold text-white transition-colors hover:border-(--accent-text) hover:text-(--accent-text) sm:text-base"
        >
          See every step, from search to the door
          <Arrow className="text-2xl" />
        </Link>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// One booking beats ten group chats
// ---------------------------------------------------------------------------

const DIY = [
  "Message a venue, caterer, DJ, lights crew and photographer one by one",
  "Compare quotes across chat threads",
  "Chase five deposits and five contracts",
  "Hope everyone shows up on time",
];

const WITH_US = [
  "One package with everything in it",
  "One price, shown before you book",
  "One booking for the whole night",
  "One Event Foxer in charge on the night",
];

export function Comparison() {
  return (
    <section className="px-5 pb-24 sm:px-10 sm:pb-32">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <SheetHead
            title="One booking beats ten group chats."
            line="Planning a night yourself means a thread for every supplier. A package puts them in one place."
          />
        </Reveal>
        <div className="grid gap-4 md:grid-cols-2">
          <div className="rounded-2xl border border-white/15 p-6 sm:p-8">
            <h3 className={MONO}>Doing it yourself</h3>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-white/70">
              {DIY.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl border-2 border-(--accent-text) bg-surface p-6 sm:p-8">
            <h3 className="font-landing-mono text-xs font-bold uppercase tracking-[0.12em] text-(--accent-text)">
              With FoxPassport
            </h3>
            <ul className="mt-4 list-disc space-y-2 pl-5 text-base leading-relaxed text-white marker:text-(--accent-text)">
              {WITH_US.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// Book with confidence
// ---------------------------------------------------------------------------

// Only what the platform does today. A guarantee, its terms and support hours
// join here once they are confirmed (landing redesign plan, decision D4).
const TRUST = [
  {
    title: "Verified by our team",
    line: "Every Foxer sends their ID and business documents, and our team reviews them before a listing goes live.",
  },
  {
    title: "Prices up front",
    line: "See prices before you sign up, in the currency you choose. Some packages are priced on request.",
  },
  {
    title: "One person in charge",
    line: "The Event Foxer who built your package puts the team together and runs the night.",
  },
];

export function Trust() {
  return (
    <section className="px-5 pb-24 sm:px-10 sm:pb-32">
      <div className="mx-auto max-w-6xl">
        <Reveal>
          <SheetHead
            title={
              <>
                Book with{" "}
                <span className="text-(--accent-text)">confidence</span>.
              </>
            }
            line="Who you book, what it costs and who runs it, settled before the night."
          />
        </Reveal>
        <ul className="grid gap-4 md:grid-cols-3">
          {TRUST.map((t) => (
            <li
              key={t.title}
              className="rounded-2xl border border-white/15 bg-surface p-6"
            >
              <h3 className="font-landing-display text-2xl text-white">
                {t.title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-white/75">
                {t.line}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

// ---------------------------------------------------------------------------
// For event businesses: the way to /earn
// ---------------------------------------------------------------------------

export function BusinessTeaser() {
  return (
    <section className="px-5 pb-24 sm:px-10 sm:pb-32">
      <Link
        href="/earn"
        className="group mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-6 rounded-2xl bg-accent p-8 text-black transition-colors hover:bg-accent-hover sm:p-10"
      >
        <span className="max-w-2xl">
          <span className="font-landing-mono block text-xs font-bold uppercase tracking-[0.16em]">
            For event businesses
          </span>
          <span className="mt-3 block font-landing-display text-3xl leading-[0.95] sm:text-4xl">
            Run a venue, catering or sound business?
          </span>
          <span className="mt-3 block text-base">
            List once and get booked into complete event packages.
          </span>
        </span>
        <span className="inline-flex items-center gap-3 text-base font-extrabold">
          See how it works for businesses
          <Arrow className="text-2xl" />
        </span>
      </Link>
    </section>
  );
}

// ---------------------------------------------------------------------------
// FAQ
// ---------------------------------------------------------------------------

export function Faq() {
  const cities = useCities(6);
  const where =
    cities.length > 0
      ? `Right now you'll find packages in ${cities
          .map((c) => c.city)
          .join(", ")}, with more cities coming.`
      : "Search any city from the top of the page to see what's open there.";

  const items: { q: string; a: React.ReactNode }[] = [
    {
      q: "What is a Foxer?",
      a: "A Foxer is a verified event business on FoxPassport: a venue, a supplier of gear, food or talent, or an Event Foxer who puts them together into packages. A Citizen is a member who books events.",
    },
    {
      q: "Do I need an account to look around?",
      a: "No. Browse packages and prices without one. You only sign up when you book.",
    },
    {
      q: "Can I change what's in a package?",
      a: "Yes. Use Customize on the package page to change what's in it, or message its Event Foxer for a custom build.",
    },
    {
      q: "Where is FoxPassport available?",
      a: `FoxPassport is launching worldwide, city by city. ${where}`,
    },
    {
      q: "What are stamps and the Republic?",
      a: "You collect a stamp in your FoxPassport for every event you attend. The Republic is the FoxPassport community feed, where members share their nights.",
    },
    {
      q: "I run an event business. How do I join?",
      a: (
        <>
          Pick your role on the{" "}
          <Link
            href="/earn"
            className="font-bold text-(--accent-text) underline underline-offset-4"
          >
            For businesses
          </Link>{" "}
          page. Listing is free, and our team reviews every application.
        </>
      ),
    },
  ];

  return (
    <section id="faq" className="scroll-mt-24 px-5 pb-24 sm:px-10 sm:pb-32">
      <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-16">
        <h2 className="font-landing-display text-4xl leading-[0.92] text-white sm:text-6xl">
          Good questions.
        </h2>
        <div className="border-t border-white/15">
          {items.map((item) => (
            <details
              key={item.q}
              className="group border-b border-white/15 py-5"
            >
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-lg font-bold text-white [&::-webkit-details-marker]:hidden">
                {item.q}
                <span
                  aria-hidden
                  className="font-landing-mono text-xl text-white/60 transition-transform group-open:rotate-45"
                >
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-2xl text-base leading-relaxed text-white/75">
                {item.a}
              </p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
