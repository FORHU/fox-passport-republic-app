import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen, renderHook } from "@testing-library/react";
import { packageContents } from "@/app/event/[eventId]/_hooks/packageContents";
import { EventInclusions } from "@/app/event/[eventId]/_components/EventInclusions";
import type { EventTemplateDetail } from "@/features/event/api/event-templates";

/**
 * app#527: the event page lists exactly the saved package lines, each with
 * its Supplier's answer, and the builder's Preview reads the same saved
 * package.
 */

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));

const photos = (owner = "Marco Santos") => ({
  id: "s1",
  name: "Golden Hour Photos",
  category: "photography",
  price: 0,
  billingRate: "per_event",
  images: [],
  ownerId: "p1",
  description: "Two hours of photos",
  owner: { id: "p1", name: owner },
});

const withService = (line: Record<string, unknown>) =>
  ({
    id: "t1",
    name: "Rooftop Social",
    templateServices: [{ id: "l1", ...line }],
  }) as unknown as EventTemplateDetail;

const only = (template: EventTemplateDetail) => {
  const items = packageContents(template);
  expect(items).toHaveLength(1);
  return items[0];
};

describe("Package line status (app#527)", () => {
  it("omits an explicitly withdrawn Supplier line from the included items", () => {
    expect(
      packageContents(
        withService({
          supplierWithdrawnAt: "2026-12-18T00:00:00.000Z",
          service: photos(),
        }),
      ),
    ).toEqual([]);
  });

  it.each(["accepted", "secured"])(
    "shows a %s line's item and provider with no label",
    (status) => {
      const line = only(
        withService({
          matched: true,
          matchRequestStatus: status,
          service: photos(),
        }),
      );
      expect(line).toMatchObject({
        name: "Golden Hour Photos",
        kind: "Service · Photography",
        provider: "Marco Santos",
        status: "confirmed",
      });
    },
  );

  it("treats a line that joined at once (not matched) as confirmed", () => {
    const line = only(withService({ matched: false, service: photos() }));
    expect(line.status).toBe("confirmed");
  });

  it("shows a waiting line's provider, awaiting confirmation", () => {
    const line = only(
      withService({
        matched: true,
        matchRequestStatus: "pending",
        service: photos(),
      }),
    );
    expect(line).toMatchObject({
      provider: "Marco Santos",
      status: "awaiting",
    });
  });

  it("never shows an unknown answer as confirmed", () => {
    const line = only(
      withService({
        matched: true,
        matchRequestStatus: "paused",
        service: photos(),
      }),
    );
    expect(line.status).toBe("awaiting");
  });

  it.each(["declined", "expired"])(
    "hides a %s provider but keeps the line as what's needed",
    (status) => {
      const line = only(
        withService({
          matched: true,
          matchRequestStatus: status,
          description: "Event photographer",
          service: photos(),
        }),
      );
      expect(line).toMatchObject({
        name: "Event photographer",
        kind: "Service · Photography",
        status: "toConfirm",
        desc: "",
      });
      expect(line.provider).toBeUndefined();
      expect(line.imageUrl).toBeUndefined();
    },
  );

  it("lists an open line with no Supplier yet", () => {
    const line = only(
      withService({
        matched: false,
        service: null,
        description: "DJ for 3 hours",
      }),
    );
    expect(line).toMatchObject({
      name: "DJ for 3 hours",
      kind: "Service",
      status: "toConfirm",
    });
  });

  it("names an open line by its kind when it has no description", () => {
    const template = {
      id: "t1",
      name: "x",
      templateVenues: [{ venue: null }],
      templateAssets: [{ asset: null, quantity: 4, isOptional: true }],
    } as unknown as EventTemplateDetail;
    expect(
      packageContents(template).map(({ name, kind, optional, status }) => ({
        name,
        kind,
        optional,
        status,
      })),
    ).toEqual([
      { name: "A venue", kind: "Venue", optional: false, status: "toConfirm" },
      { name: "Gear", kind: "Gear × 4", optional: true, status: "toConfirm" },
    ]);
  });

  it("shows a replacement on the same line by its own answer", () => {
    const line = only(
      withService({
        matched: true,
        matchRequestStatus: "pending",
        declineReason: null,
        service: photos("Ana Cruz"),
      }),
    );
    expect(line).toMatchObject({ provider: "Ana Cruz", status: "awaiting" });
  });

  it("hides a declined venue's city", () => {
    const template = {
      id: "t1",
      name: "x",
      templateVenues: [
        {
          matched: true,
          matchRequestStatus: "declined",
          venue: { id: "v1", name: "Rooftop", city: "Makati", images: [] },
        },
      ],
    } as unknown as EventTemplateDetail;
    expect(packageContents(template)[0]).toMatchObject({
      name: "A venue",
      kind: "Venue",
      status: "toConfirm",
    });
  });
});

describe("heldVenue (app#527)", () => {
  it("skips a declined or expired venue for the header, map and share image", async () => {
    const { heldVenue } =
      await import("@/app/event/[eventId]/_hooks/packageContents");
    const template = {
      id: "t1",
      name: "x",
      templateVenues: [
        {
          matched: true,
          matchRequestStatus: "declined",
          venue: { name: "Gone" },
        },
        {
          matched: true,
          matchRequestStatus: "expired",
          venue: { name: "Late" },
        },
        { venue: null },
        {
          matched: true,
          matchRequestStatus: "pending",
          venue: { name: "Asked" },
        },
      ],
    } as unknown as EventTemplateDetail;
    expect(heldVenue(template)?.name).toBe("Asked");
    expect(
      heldVenue({
        ...template,
        templateVenues: template.templateVenues!.slice(0, 3),
      })?.name,
    ).toBeUndefined();
  });
});

describe("EventInclusions labels (app#527)", () => {
  it("labels waiting and open lines, and nothing on confirmed ones", () => {
    render(
      <EventInclusions
        inclusions={[
          { name: "Photos", icon: "star", desc: "", status: "confirmed" },
          { name: "Lights", icon: "category", desc: "", status: "awaiting" },
          { name: "DJ", icon: "star", desc: "", status: "toConfirm" },
        ]}
      />,
    );
    expect(screen.getAllByText("Awaiting confirmation")).toHaveLength(1);
    expect(screen.getAllByText("Provider to be confirmed")).toHaveLength(1);
  });
});

describe("Builder Preview reads the saved package (app#527)", () => {
  it("lists and prices the saved package, ignoring the builder's local items", async () => {
    const { useEventBuilderStore } =
      await import("@/features/event/store/useEventBuilderStore");
    useEventBuilderStore.setState({
      baseItems: [
        {
          id: "local",
          name: "Unsaved item",
          icon: "star",
          desc: "",
          cost: 999,
        },
      ],
    } as never);
    const { useEventDetail } =
      await import("@/app/event/[eventId]/_hooks/useEventDetail");
    const saved = {
      ...withService({
        matched: true,
        matchRequestStatus: "accepted",
        service: photos(),
      }),
      estimatedTotal: 5000,
      platformFeeAmount: 250,
    } as unknown as EventTemplateDetail;

    const { result } = renderHook(() => useEventDetail(undefined, true, saved));

    expect(result.current.inclusions.map((i) => i.name)).toEqual([
      "Golden Hour Photos",
    ]);
    expect(result.current.price).toBe(5000);
    expect(result.current.platformFee).toBe(250);
  });
});
