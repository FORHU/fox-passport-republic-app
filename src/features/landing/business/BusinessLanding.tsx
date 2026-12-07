"use client";

import Link from "next/link";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { signInThen } from "@/shared/auth/returnTo";
import { EarnBlock } from "@/features/landing/journey/sections";
import { SheetHead } from "@/features/landing/journey/booking";
import { Arrow } from "@/features/landing/journey/Arrow";
import { Reveal } from "@/features/landing/journey/motion";

/**
 * For businesses (/earn): why and how an event business lists on FoxPassport.
 * It opens with the schedule of trades (each role links to its docs page,
 * /earn/<slug>, where the documents to apply are listed), then the way from
 * application to payout, what the dashboard gives them, and questions.
 * Commission, review time and payout timing join once they are confirmed
 * (landing redesign plan, decision D4).
 */

const STEPS = [
  {
    title: "Apply and get verified",
    line: "Send your documents. Our team reviews every application and flags only the document that needs fixing.",
  },
  {
    title: "List once",
    line: "Add photos, capacity or offerings, availability and pricing. One listing works across every package you join.",
  },
  {
    title: "Get bundled and booked",
    line: "Event Foxers add you to packages, bookers book you directly, or you bid on open supply slots.",
  },
  {
    title: "Work the night, get paid",
    line: "Guests check in by QR code. Track bookings and payouts from your dashboard.",
  },
];

const PERKS = [
  {
    title: "Bookings and calendar",
    line: "Listings, bookings and availability in one place.",
  },
  {
    title: "Client messages",
    line: "Talk to bookers and Event Foxers without leaving FoxPassport.",
  },
  { title: "Payouts", line: "See what you've earned for each event." },
  {
    title: "Your team",
    line: "Invite Event Coordinators and check-in helpers.",
  },
  {
    title: "Open supply slots",
    line: "Bid on events that still need gear, food or talent.",
  },
  {
    title: "A Republic profile",
    line: "Post offers, connect with partner venues and earn Tokens.",
  },
];

const FAQ = [
  {
    q: "Is it free to list?",
    a: "Yes. There is no listing or setup fee; a platform fee applies to bookings.",
  },
  {
    q: "What do I need to apply?",
    a: "Each role's page lists what its application asks for. Pick your role above to see it before you start.",
  },
  {
    q: "What if a document needs fixing?",
    a: "Our team flags just that document, so you can resubmit it without starting over.",
  },
  {
    q: "Where can I list?",
    a: "Anywhere. FoxPassport is launching worldwide, so list your business wherever you work.",
  },
];

const CARD = "rounded-2xl border border-white/15 bg-surface p-6";

function StartListing({ className }: { className: string }) {
  const user = useAuthStore((s) => s.user);
  // /onboarding is protected: signed out, sign in first.
  return user ? (
    <Link href="/onboarding" className={className}>
      Start my free listing
      <Arrow className="text-2xl" />
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => signInThen("/onboarding")}
      className={`${className} cursor-pointer text-left`}
    >
      Start my free listing
      <Arrow className="text-2xl" />
    </button>
  );
}

export default function BusinessLanding() {
  return (
    <>
      <div className="pt-16 sm:pt-20">
        <EarnBlock heading="h1" />
      </div>

      <section className="border-y border-white/15 px-5 py-16 sm:px-10 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SheetHead
              title={
                <>
                  From application to{" "}
                  <span className="text-(--accent-text)">payout</span>.
                </>
              }
              line="How a listing turns into bookings."
            />
          </Reveal>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className={CARD}>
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
        </div>
      </section>

      <section className="px-5 py-16 sm:px-10 sm:py-24">
        <div className="mx-auto max-w-6xl">
          <Reveal>
            <SheetHead
              title="One dashboard for the business."
              line="Everything you need to run your bookings, once you're approved."
            />
          </Reveal>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {PERKS.map((p) => (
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
            Before you apply.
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
          </div>
        </div>
      </section>

      <section className="px-5 pb-20 sm:px-10 sm:pb-28">
        <div className="mx-auto flex max-w-6xl flex-col items-center gap-4 rounded-2xl bg-accent px-6 py-14 text-center text-black sm:px-10">
          <h2 className="font-landing-display text-5xl leading-[0.9] sm:text-6xl">
            Get on the plan.
          </h2>
          <p className="text-base">
            Free to list. Every application is reviewed by our team.
          </p>
          <div className="mt-2 flex flex-wrap justify-center gap-3">
            <StartListing className="group inline-flex items-center gap-3 rounded-full bg-[#000] px-6 py-3 text-sm font-extrabold text-[#C4E85A] sm:text-base" />
            <Link
              href="/"
              className="inline-flex items-center gap-3 rounded-full border border-black px-6 py-3 text-sm font-extrabold sm:text-base"
            >
              I&apos;m planning an event
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
