import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ResourceItem } from "@/features/event/data/eventBuilderData";
import { builderPackageContents } from "@/features/event/utils/builderPackageContents";
import { EventInclusions } from "@/features/event/components/EventInclusions";
import { listingDetails } from "@/features/event/hooks/useEventBuilder";

/**
 * app#469: the builder shows what the package contains exactly as the
 * Citizen's event page does, through `packageContents` (app#527).
 */

const partnerVenue: ResourceItem = {
  id: "v1",
  name: "Garden Hall",
  cost: 5000,
  icon: "location_city",
  desc: "",
  resourceType: "venue",
  city: "Makati",
  affiliationStatus: "approved",
};

const photographer: ResourceItem = {
  id: "s1",
  name: "Wedding photos",
  cost: 7500,
  icon: "camera_alt",
  desc: "Full day",
  resourceType: "talent",
  category: "photography",
  providerName: "Ana Cruz",
};

const speakers: ResourceItem = {
  id: "a1",
  name: "PA speakers",
  cost: 3000,
  icon: "speaker",
  desc: "",
  resourceType: "asset",
  category: "sound_system",
  providerName: "Loud Co",
  isOptional: true,
};

describe("builderPackageContents", () => {
  it("lists the Event Foxer, venue, services and gear with their providers", () => {
    const items = builderPackageContents({
      ownerName: "Rey",
      baseItems: [partnerVenue, photographer, speakers],
    });

    expect(items.map((i) => i.kind)).toEqual([
      "Event Foxer",
      "Venue · Makati",
      "Service · Photography",
      expect.stringMatching(/sound/i),
    ]);
    expect(items[0].name).toBe("Rey");
    expect(items[1]).toMatchObject({ name: "Garden Hall", status: "confirmed" });
    expect(items[2]).toMatchObject({
      name: "Wedding photos",
      provider: "Ana Cruz",
      status: "confirmed",
    });
    expect(items[3]).toMatchObject({
      name: "PA speakers",
      provider: "Loud Co",
      optional: true,
    });
  });

  it("a venue that isn't a partner's is awaiting its Mayor's answer", () => {
    const items = builderPackageContents({
      baseItems: [{ ...partnerVenue, affiliationStatus: "none" }],
    });
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ name: "Garden Hall", status: "awaiting" });
  });

  it("shows the host's place when the package is held at one", () => {
    const items = builderPackageContents({
      baseItems: [photographer],
      place: { id: "p1", name: "Our garden", city: "Pasig" },
    });
    expect(items[0]).toMatchObject({
      name: "Our garden",
      kind: "The host's own place · Pasig",
    });
  });

  it("is empty with nothing chosen and no owner name", () => {
    expect(builderPackageContents({ baseItems: [] })).toEqual([]);
  });

  it("renders the Citizen's 'What's in this package' list", () => {
    render(
      <EventInclusions
        inclusions={builderPackageContents({
          ownerName: "Rey",
          baseItems: [photographer],
        })}
        isPreview
      />,
    );
    expect(screen.getByText("What's in this package")).toBeTruthy();
    expect(screen.getByText("Wedding photos")).toBeTruthy();
    expect(screen.getByText("by Ana Cruz")).toBeTruthy();
  });
});

describe("listingDetails", () => {
  it("reads the category and the owner", () => {
    expect(
      listingDetails({
        category: "photography",
        owner: { id: "u1", name: " Ana Cruz " },
      }),
    ).toEqual({
      category: "photography",
      providerId: "u1",
      providerName: "Ana Cruz",
    });
  });

  it("reads a category object's slug and leaves missing fields out", () => {
    expect(listingDetails({ category: { slug: "catering" } })).toEqual({
      category: "catering",
    });
    expect(listingDetails({ owner: { name: "  " } })).toEqual({});
  });
});
