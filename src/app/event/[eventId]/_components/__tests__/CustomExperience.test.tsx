import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { fireEvent, render, screen, within } from "@testing-library/react";
import type { EventTemplateDetail } from "@/features/event/api/event-templates";
import type { LiveService } from "@/features/venue/hooks/useExperienceBuilderData";
import {
  customRequestEmail,
  packageItemIds,
  packageNeeds,
  providersFrom,
} from "@/app/event/[eventId]/_components/customExperience";
import { CustomExperienceBuilderModal } from "@/app/event/[eventId]/_components/CustomExperienceBuilderModal";

/**
 * Design Custom Experience (app#467): starts from the package, shows each
 * provider's services, what the event needs, and sends the request as an
 * email the Citizen sends (choosing providers is optional).
 */

const item = (o: Partial<LiveService> & { id: string }): LiveService => ({
  name: o.id,
  price: 1000,
  icon: "star",
  desc: "",
  category: "catering",
  ...o,
});

const ITEMS: LiveService[] = [
  item({
    id: "svc-food",
    name: "Lechon Buffet",
    category: "catering",
    rawCategory: "catering",
    ownerId: "ana",
    ownerName: "Ana Reyes",
    price: 8000,
  }),
  item({
    id: "svc-photo",
    name: "Golden Hour Photos",
    category: "media",
    rawCategory: "entertainment",
    ownerId: "marco",
    ownerName: "Marco Santos",
    price: 5000,
  }),
  item({
    id: "gear-lights",
    name: "Fairy lights",
    category: "decor",
    rawCategory: "decorations",
    ownerId: "ana",
    ownerName: "Ana Reyes",
    price: 1500,
  }),
];

vi.mock("@/features/venue/hooks/useExperienceBuilderData", () => ({
  useExperienceBuilderData: () => ({
    foxers: [],
    itemsByCategory: {
      catering: [ITEMS[0]],
      media: [ITEMS[1]],
      decor: [ITEMS[2]],
    },
    isLoading: false,
  }),
}));

const template = {
  id: "tmpl-1",
  name: "Rooftop Social",
  templateServices: [
    {
      service: {
        id: "svc-food",
        name: "Lechon Buffet",
        category: "catering",
        ownerId: "ana",
        price: 8000,
        billingRate: "per_event",
        images: [],
      },
    },
  ],
} as unknown as EventTemplateDetail;

describe("custom experience helpers (app#467)", () => {
  it("knows what the package has and needs", () => {
    expect([...packageItemIds(template)]).toEqual(["svc-food"]);
    expect(packageNeeds(template)).toEqual(["Catering"]);
  });

  it("groups each provider's services, the package's own first", () => {
    const providers = providersFrom(ITEMS, template);
    expect(providers.map((p) => [p.name, p.inPackage, p.items.length])).toEqual(
      [
        ["Ana Reyes", true, 2],
        ["Marco Santos", false, 1],
      ],
    );
  });

  it("writes the request: providers optional, added, left out, notes", () => {
    const providers = providersFrom(ITEMS, template);
    const { href, subject, body } = customRequestEmail({
      template,
      items: ITEMS,
      selectedIds: new Set(["svc-photo"]),
      chosenProviders: [],
      notes: "  A mariachi band, please  ",
    });
    expect(subject).toBe("Custom experience request: Rooftop Social");
    expect(body).toContain("Providers: the Event Foxer can choose.");
    expect(body).toContain("Add:\n- Golden Hour Photos (by Marco Santos)");
    expect(body).toContain("Leave out:\n- Lechon Buffet (by Ana Reyes)");
    expect(body).toContain("Anything else:\nA mariachi band, please");
    expect(href.startsWith("mailto:support@foxpassport.com?subject=")).toBe(
      true,
    );
    expect(decodeURIComponent(href.split("&body=")[1])).toBe(body);

    const withProviders = customRequestEmail({
      template,
      items: ITEMS,
      selectedIds: new Set(["svc-food"]),
      chosenProviders: [providers[1]],
      notes: "",
    });
    expect(withProviders.body).toContain("Providers I'd like:\n- Marco Santos");
    expect(withProviders.body).not.toContain("Leave out");
  });
});

describe("CustomExperienceBuilderModal (app#467)", () => {
  const open = () =>
    render(
      <CustomExperienceBuilderModal
        isOpen
        onClose={() => {}}
        venuePrice={30000}
        template={template}
      />,
    );

  it("starts from the package: its provider chosen, its kind needed", () => {
    open();
    expect(screen.getByText("This event needs")).toBeInTheDocument();
    expect(screen.getAllByText("Catering").length).toBeGreaterThan(0);
    const ana = screen
      .getByRole("heading", { level: 4, name: /Ana Reyes/ })
      .closest("div.rounded-2xl")!;
    expect(
      within(ana as HTMLElement).getByText("In this package"),
    ).toBeVisible();
    expect(
      within(ana as HTMLElement).getByRole("button", { name: "Chosen" }),
    ).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByText(/choosing providers is optional/i)).toBeVisible();
  });

  it("opens a provider's services to review them", () => {
    open();
    fireEvent.click(screen.getByRole("button", { name: "See services (1)" }));
    expect(screen.getByText("Golden Hour Photos")).toBeVisible();
  });

  it("sends by email, says nothing is booked, and never fakes a send", () => {
    open();
    // One in the sidebar, one in the phone bar.
    const [send] = screen.getAllByRole("link", {
      name: /send request by email/i,
    });
    expect(send.getAttribute("href")).toMatch(
      /^mailto:support@foxpassport\.com\?subject=/,
    );
    fireEvent.click(send);
    expect(screen.getByText("Finish in your email")).toBeVisible();
    expect(
      screen.getByText(/nothing has been booked or charged/i),
    ).toBeVisible();
    expect(screen.queryByText(/request launched/i)).not.toBeInTheDocument();
  });
});
