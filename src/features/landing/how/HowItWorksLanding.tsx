"use client";

import Link from "next/link";
import { SheetHead } from "@/features/landing/journey/booking";
import { FloorPlan } from "@/features/landing/journey/FloorPlan";
import { ClosingCta } from "@/features/landing/journey/sections";
import { Arrow } from "@/features/landing/journey/Arrow";
import { Reveal } from "@/features/landing/journey/motion";

/**
 * How it works (/how-it-works): every step of booking a night, from the search
 * to the stamp, then what's in a package, who does what and how prices work.
 * Each line describes what the app does today: the booking page, checkout
 * and booking details say the same (paid out after completion, QR code at
 * the entrance). Anything still unconfirmed (refunds, support hours) stays
 * out (landing redesign plan, decision D4).
 */

const MONO =
  "font-landing-mono text-xs font-bold uppercase tracking-[0.12em] text-white/70";

const STEPS: { title: string; line: string; details: string[] }[] = [
  {
    title: "Find a package",
    line: "Search a city and a date, or browse by kind of event.",
    details: [
      "Each package lists the venue, the gear, the services and the crew that come with it.",
      "You see who built it: the Event Foxer who runs the night.",
      "The estimated total shows before you sign up, in the currency you choose.",
      "No account needed to look around.",
    ],
  },
  {
    title: "Make it yours",
    line: "Set the details on the booking page, and the price follows.",
    details: [
      "Pick the date, the start and end time, and the number of guests.",
      "Remove optional items you don't need. The venue always stays.",
      "Add special requests, like allergies or a birthday to celebrate.",
      "Want something else? Design a custom experience from services such as food and drink, decor, and photo and video, or ask the Event Foxer in a message.",
    ],
  },
  {
    title: "Book and pay",
    line: "Reserving doesn't charge you. You pay once, at checkout.",
    details: [
      "Sign up or sign in when you reserve, and carry on where you left off.",
      "Checkout shows the package estimate and the service fee as separate lines.",
      "One payment covers the whole package.",
    ],
  },
  {
    title: "The Event Foxer confirms",
    line: "The Event Foxer reviews and locks in your event details.",
    details: [
      "Providers aren't paid at checkout. They're paid at least 72 hours after the booking ends.",
      "Questions before the night? Keep talking to the Event Foxer in Messages.",
    ],
  },
  {
    title: "On the night",
    line: "Show your booking's QR code to the Event Foxer at the entrance.",
    details: [
      "The team from your package sets up and runs the night, with the Event Foxer in charge.",
      "The booking is completed when you're checked in. Providers are paid at least 72 hours after it ends.",
    ],
  },
  {
    title: "After the night",
    line: "Every event you attend adds a stamp to your FoxPassport.",
    details: [
      "Write a review of your night.",
      "Share it in the Republic, the FoxPassport community feed.",
    ],
  },
];

const PEOPLE = [
  {
    who: "You",
    line: "Pick a package, make it yours and book it. You only need an account when you book.",
  },
  {
    who: "Event Foxer",
    line: "Builds the package from verified Foxers, confirms your booking and runs the night.",
  },
  {
    who: "Venue Foxer",
    line: "Lists the venue: its spaces, capacity and availability.",
  },
  {
    who: "Gear, food and talent",
    line: "Foxers who supply sound, lights, catering, performers and more, booked into the package.",
  },
];

const PRICES = [
  {
    title: "Estimated total",
    line: "Packages with a price show the estimated total up front: the package itself plus the service fee.",
  },
  {
    title: "It follows your choices",
    line: "Remove optional items on the booking page and the total drops before you pay.",
  },
  {
    title: "Price on request",
    line: "Some packages are priced for each event. Ask the Event Foxer for a quote.",
  },
  {
    title: "Your currency",
    line: "Prices show in the currency you choose, wherever you're booking.",
  },
];

const FAQ = [
  {
    q: "When am I charged?",
    a: "At checkout, once you've set the details. Reserving a package doesn't charge you.",
  },
  {
    q: "Who gets my payment, and when?",
    a: "You pay FoxPassport at checkout. The booking is completed when you're checked in on the day. The providers in your package are paid at least 72 hours after the booking ends.",
  },
  {
    q: "Can I change what's in a package?",
    a: "Yes. Remove optional items on the booking page, design a custom experience, or message the Event Foxer for a custom build.",
  },
  {
    q: "How do I get in on the night?",
    a: "Show the QR code on your booking to the Event Foxer at the entrance.",
  },
];

const CARD = "rounded-2xl border border-white/15 bg-surface p-6";

export default function HowItWorksLanding() {
  return (
    <>
      <section className="px-5 pb-16 pt-16 sm:px-10 sm:pb-24 sm:pt-20">
        <div className="mx-auto max-w-6xl">
          <p className={MONO}>How it works</p>
          <h1 className="mt-4 max-w-4xl font-landing-display text-5xl leading-[0.9] text-white sm:text-7xl">
            From a search to the{" "}
            <span className="text-(--accent-text)">door</span>.
          </h1>
          <p className="mt-6 max-w-2xl text-base leading-relaxed text-white/75 sm:text-lg">
            How a night gets booked on FoxPassport, step by step: what you
            choose, what you pay, who confirms it and what happens on the night.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              href="/packages"
              className="group inline-flex items-center gap-3 rounded-full bg-accent px-6 py-3 text-sm font-extrabold text-black transition-colors hover:bg-accent-hover sm:text-base"
            >
              Find a package
              <Arrow className="text-2xl" />
            </Link>
            <Link
              href="#zones"
              className="inline-flex items-center gap-3 rounded-full border border-white/30 px-6 py-3 text-sm font-extrabold text-white transition-colors hover:border-(--accent-text) hover:text-(--accent-text) sm:text-base"
            >
              What&apos;s in a package
            </Link>
          </div>
        </div>
      </section>

      <section
        id="steps"
        className="scroll-mt-24 border-y border-white/15 px-5 py-16 sm:px-10 sm:py-24"
      >
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SheetHead
              title={
                <>
                  Six steps to your{" "}
                  <span className="text-(--accent-text)">night</span>.
                </>
              }
              line="One booking for the whole night, with one Event Foxer in charge from the first message to the door."
            />
          </Reveal>
          <ol className="border-t border-white/15">
            {STEPS.map((s, i) => (
              <li
                key={s.title}
                className="grid gap-4 border-b border-white/15 py-8 md:grid-cols-[5rem_minmax(0,1fr)_minmax(0,1fr)] md:gap-8"
              >
                <p className="font-landing-display text-4xl leading-none text-(--accent-text)">
                  {String(i + 1).padStart(2, "0")}
                </p>
                <div>
                  <h3 className="font-landing-display text-3xl leading-[0.95] text-white">
                    {s.title}
                  </h3>
                  <p className="mt-3 text-base leading-relaxed text-white/85">
                    {s.line}
                  </p>
                </div>
                <ul className="list-disc space-y-2 pl-5 text-sm leading-relaxed text-white/75 marker:text-(--accent-text) sm:text-base">
                  {s.details.map((d) => (
                    <li key={d}>{d}</li>
                  ))}
                </ul>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="px-5 py-16 sm:px-10 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <FloorPlan />
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-10 sm:pb-24">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SheetHead
              title="Who does what."
              line="Every Foxer is verified by our team before a listing goes live."
            />
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PEOPLE.map((p) => (
              <li key={p.who} className={CARD}>
                <h3 className="font-landing-display text-2xl text-white">
                  {p.who}
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-white/75">
                  {p.line}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-10 sm:pb-24">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SheetHead
              title={
                <>
                  How prices <span className="text-(--accent-text)">work</span>.
                </>
              }
              line="What you see before you book is what checkout adds up."
            />
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {PRICES.map((p) => (
              <li key={p.title} className={CARD}>
                <h3 className="text-lg font-bold text-white">{p.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-white/75">
                  {p.line}
                </p>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-5 pb-16 sm:px-10 sm:pb-24">
        <div className="mx-auto grid max-w-6xl gap-10 lg:grid-cols-[minmax(0,22rem)_1fr] lg:gap-16">
          <h2 className="font-landing-display text-4xl leading-[0.92] text-white sm:text-6xl">
            About booking.
          </h2>
          <div className="border-t border-white/15">
            {FAQ.map((item) => (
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
            <p className="pt-5 text-base text-white/75">
              More questions?{" "}
              <Link
                href="/#faq"
                className="font-bold text-(--accent-text) underline underline-offset-4"
              >
                See all questions
              </Link>
              .
            </p>
          </div>
        </div>
      </section>

      <ClosingCta />
    </>
  );
}
