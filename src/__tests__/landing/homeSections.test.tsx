import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

// jsdom has no IntersectionObserver; the sections' scroll-reveal needs one.
vi.stubGlobal(
  "IntersectionObserver",
  class {
    observe() {}
    unobserve() {}
    disconnect() {}
  },
);

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("@/shared/components/ui/Money", () => ({
  Money: ({ amount }: { amount: number }) => <span>{amount}</span>,
}));

const live = {
  events: [] as any[],
  venues: [] as any[],
  venueCount: null as number | null,
  foxers: 0,
};
vi.mock("@/features/landing/journey/data", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/landing/journey/data")>()),
  useEvents: () => live.events,
  useEventsQuery: () => ({
    data: live.events,
    isPending: false,
    isError: false,
  }),
  useVenues: () => live.venues,
  useVenueCount: () => live.venueCount,
  useFoxerTotal: () => live.foxers,
}));

import {
  lowestPriceByKind,
  topCities,
  type LandingEventLocation,
} from "@/features/landing/journey/data";
import {
  BusinessTeaser,
  CityIndex,
  Faq,
  HowItWorks,
  ProofStrip,
} from "@/features/landing/journey/home-sections";
import { ClosingCta } from "@/features/landing/journey/sections";
import { EventTypes } from "@/features/landing/journey/booking";
import BusinessLanding from "@/features/landing/business/BusinessLanding";
import HowItWorksLanding from "@/features/landing/how/HowItWorksLanding";
import { ROLES } from "@/features/landing/journey/data";

const event = (id: string, extra: Record<string, unknown> = {}) => ({
  id,
  name: `Event ${id}`,
  ...extra,
});

const location = (
  city: string,
  country: string,
  lat: number,
  lng: number,
  ids: string[],
): LandingEventLocation => ({
  key: `${city}|${country}`,
  city,
  country,
  lat,
  lng,
  events: ids.map((id) => event(id)),
});

beforeEach(() => {
  live.events = [];
  live.venues = [];
  live.venueCount = null;
  live.foxers = 0;
});

describe("landing data helpers", () => {
  it("takes the lowest priced event of each kind and skips unpriced ones", () => {
    expect(
      lowestPriceByKind([
        event("a", { category: "wedding", estimatedTotal: 900 }),
        event("b", { category: "wedding", estimatedTotal: 400 }),
        event("c", { category: "birthday", estimatedTotal: 0 }),
        event("d", { category: "corporate" }),
        event("e", { estimatedTotal: 50 }),
      ]),
    ).toEqual({ wedding: 400 });
  });

  it("lists the busiest cities worldwide, one per city, with its country", () => {
    const cities = topCities(
      [
        location("Paris", "France", 48.85, 2.35, ["p1", "p2"]),
        location("Paris", "France", 48.86, 2.34, ["p2", "p3"]),
        location("Tokyo", "Japan", 35.68, 139.69, ["t1"]),
        location("Austin", "United States", 30.27, -97.74, ["a1", "a2"]),
      ],
      2,
    );
    expect(cities).toEqual([
      { city: "Paris", country: "France", count: 3 },
      { city: "Austin", country: "United States", count: 2 },
    ]);
  });
});

describe("proof strip", () => {
  it("shows nothing until there is something to count", () => {
    const { container } = render(<ProofStrip />);
    expect(container.innerHTML).toBe("");
  });

  it("leaves out zero counts and never claims a capped sample as the total", () => {
    live.events = Array.from({ length: 300 }, (_, i) => event(`e${i}`));
    live.venueCount = 0;
    live.foxers = 12;
    render(<ProofStrip />);
    const strip = screen.getByRole("region", {
      name: "FoxPassport in numbers",
    });
    expect(within(strip).getByText("Ready-made packages")).toBeTruthy();
    expect(within(strip).getByText("Verified Foxers")).toBeTruthy();
    expect(within(strip).queryByText("Venues on the map")).toBeNull();
    expect(strip.textContent).toContain("+");
  });
});

describe("browse by city", () => {
  it("is hidden while no city has a bookable event", () => {
    const { container } = render(<CityIndex />);
    expect(container.innerHTML).toBe("");
  });

  it("links each live city to its package results", () => {
    live.events = [
      event("x", {
        targetCity: "Lisbon",
        targetCountry: "Portugal",
        lat: 38.72,
        lng: -9.14,
      }),
    ];
    render(<CityIndex />);
    expect(
      screen.getByRole("link", { name: /Lisbon/ }).getAttribute("href"),
    ).toBe("/packages?city=Lisbon&label=Lisbon");
    expect(screen.getByText("Portugal")).toBeTruthy();
  });
});

describe("kinds of event", () => {
  it("shows a from price only for kinds with a priced event", () => {
    live.events = [event("w", { category: "wedding", estimatedTotal: 1500 })];
    render(<EventTypes />);
    const wedding = screen.getByRole("link", { name: /Wedding/ });
    expect(wedding.textContent).toContain("From 1500");
    const birthday = screen.getByRole("link", { name: /Birthday/ });
    expect(birthday.textContent).not.toContain("From");
  });
});

// The home page keeps three short steps; every step in detail, the floor plan
// and how prices work live on their own page.
describe("how it works", () => {
  it("keeps three short steps on the home page and links to every step", () => {
    render(<HowItWorks />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(3);
    expect(screen.queryByText(/What.s in every/)).toBeNull();
    expect(
      screen.getByRole("link", { name: /See every step/ }).getAttribute("href"),
    ).toBe("/how-it-works");
  });

  it("explains every step on its own page, with the floor plan and prices", () => {
    render(<HowItWorksLanding />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    const steps = screen
      .getByRole("heading", { level: 2, name: /Six steps/ })
      .closest("section")!;
    expect(within(steps).getAllByRole("heading", { level: 3 })).toHaveLength(6);
    for (const step of [
      "Find a package",
      "Make it yours",
      "Book and pay",
      "The Event Foxer confirms",
      "On the night",
      "After the night",
    ]) {
      expect(
        screen.getByRole("heading", { level: 3, name: step }),
      ).toBeTruthy();
    }
    // The payment wording matches what the booking page tells bookers.
    expect(
      screen.getAllByText(/paid after the booking is completed/)[0],
    ).toBeTruthy();
    expect(
      screen.getAllByText(/completed when you.re checked in/)[0],
    ).toBeTruthy();
    expect(
      screen.getByRole("heading", {
        level: 2,
        name: /What.s in every package/,
      }),
    ).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: /Book the whole plan/ })
        .getAttribute("href"),
    ).toBe("/packages");
    expect(
      screen.getByRole("heading", { level: 2, name: /How prices work/ }),
    ).toBeTruthy();
  });
});

describe("ways on", () => {
  it("sends businesses to /earn from the teaser and the closing card", () => {
    render(
      <>
        <BusinessTeaser />
        <ClosingCta />
      </>,
    );
    expect(
      screen
        .getByRole("link", { name: /Run a venue, catering or sound business/ })
        .getAttribute("href"),
    ).toBe("/earn");
    expect(
      screen
        .getByRole("link", { name: /List your business/ })
        .getAttribute("href"),
    ).toBe("/earn");
    expect(
      screen.getByRole("link", { name: /Find a package/ }).getAttribute("href"),
    ).toBe("/packages");
  });

  it("answers where FoxPassport is from live cities, not a fixed list", () => {
    live.events = [
      event("x", {
        targetCity: "Lisbon",
        targetCountry: "Portugal",
        lat: 38.72,
        lng: -9.14,
      }),
    ];
    render(<Faq />);
    expect(screen.getByText(/launching worldwide.*Lisbon/)).toBeTruthy();
  });
});

describe("for businesses page", () => {
  it("leads with one h1 and links every role to its docs page", () => {
    render(<BusinessLanding />);
    expect(screen.getAllByRole("heading", { level: 1 })).toHaveLength(1);
    for (const r of ROLES) {
      expect(
        screen
          .getByRole("link", { name: new RegExp(`^${r.name}`) })
          .getAttribute("href"),
      ).toBe(`/earn/${r.key}`);
    }
  });
});

// FoxPassport launches worldwide: no peso signs or Philippine-only payment
// apps in the landing's own copy (prices go through <Money>).
describe("global copy", () => {
  const files = (dir: string): string[] =>
    readdirSync(dir).flatMap((name) => {
      const path = join(dir, name);
      return statSync(path).isDirectory() ? files(path) : [path];
    });

  it("has no hardcoded peso prices or local payment apps", () => {
    const root = join(process.cwd(), "src", "features", "landing");
    for (const file of files(root).filter((f) => /\.tsx?$/.test(f))) {
      const text = readFileSync(file, "utf8");
      expect(text, file).not.toMatch(/₱|\bGCash\b|\bPayMaya\b|\bViber\b/);
    }
  });
});
