import "@testing-library/jest-dom";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { packageContents } from "@/app/event/[eventId]/_hooks/packageContents";
import { EventInclusions } from "@/app/event/[eventId]/_components/EventInclusions";
import type { EventTemplateDetail } from "@/features/event/api/event-templates";

/**
 * The event page lists what a package includes (app#466): who runs it, where,
 * and every service and item, each saying what it is and who supplies it,
 * built from the package alone.
 */

const resource = {
  price: 0,
  billingRate: "per_event",
  images: [],
  ownerId: "u",
};

const template = {
  id: "tmpl-1",
  name: "Rooftop Social",
  owner: { id: "ef-1", name: "Kevin Bautista" },
  templateVenues: [
    {
      venue: {
        ...resource,
        id: "v1",
        name: "Legazpi Rooftop Terrace",
        category: "mix",
        city: "Makati",
        description: "Open-air deck",
      },
    },
  ],
  templateServices: [
    {
      service: {
        ...resource,
        id: "s1",
        name: "Golden Hour Photos",
        category: "photography",
        owner: { id: "p1", name: "Marco Santos", username: "marco" },
      },
    },
  ],
  templateAssets: [
    {
      quantity: 12,
      isOptional: true,
      asset: {
        ...resource,
        id: "a1",
        name: "Fairy lights",
        category: "decorations",
        owner: { id: "p2", name: "Sarah Lim", username: "sarah" },
      },
    },
  ],
} as unknown as EventTemplateDetail;

describe("packageContents (app#466)", () => {
  it("lists who runs it, where, and each service and item with what it is", () => {
    const items = packageContents(template);
    expect(
      items.map(({ name, kind, provider, optional }) => ({
        name,
        kind,
        provider,
        optional,
      })),
    ).toEqual([
      {
        name: "Kevin Bautista",
        kind: "Event Foxer",
        provider: undefined,
        optional: undefined,
      },
      {
        name: "Legazpi Rooftop Terrace",
        kind: "Venue · Makati",
        provider: undefined,
        optional: false,
      },
      {
        name: "Golden Hour Photos",
        kind: "Service · Photography",
        provider: "Marco Santos",
        optional: false,
      },
      {
        name: "Fairy lights",
        kind: "Decorations × 12",
        provider: "Sarah Lim",
        optional: true,
      },
    ]);
  });

  it("names the host's own Place, with its city only", () => {
    const items = packageContents({
      id: "t2",
      name: "Garden party",
      place: { id: "pl1", name: "Lola's Garden", city: "Tagaytay" },
    } as unknown as EventTemplateDetail);
    expect(items).toEqual([
      expect.objectContaining({
        name: "Lola's Garden",
        kind: "The host's own place · Tagaytay",
      }),
    ]);
  });

  it("invents nothing the package doesn't have", () => {
    expect(packageContents(null)).toEqual([]);
    expect(
      packageContents({ id: "t3", name: "Empty" } as EventTemplateDetail),
    ).toEqual([]);
  });
});

describe("EventInclusions (app#466)", () => {
  it("shows each line's kind, provider and add-on status", () => {
    render(<EventInclusions inclusions={packageContents(template)} />);
    expect(
      screen.getByRole("heading", { name: /what's in this package/i }),
    ).toBeInTheDocument();
    expect(screen.getByText("Event Foxer")).toBeInTheDocument();
    expect(screen.getByText("by Marco Santos")).toBeInTheDocument();
    expect(screen.getByText("Optional add-on")).toBeInTheDocument();
    expect(screen.getByText("Fairy lights")).toBeInTheDocument();
  });
});
