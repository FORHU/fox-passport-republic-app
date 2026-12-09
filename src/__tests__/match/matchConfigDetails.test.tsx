import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import type { Foxer } from "@/shared/api/foxers";

vi.mock("next/image", () => ({
  default: ({ alt, fill: _fill, priority: _priority, ...props }: any) => (
    <img alt={alt ?? ""} {...props} />
  ),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  useParams: () => ({ foxerId: "fox-1" }),
}));

vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: () => ({ isAuthenticated: true, openLogin: vi.fn() }),
  onAccountChange: vi.fn(),
}));

const api = vi.hoisted(() => ({ foxer: null as Foxer | null }));
vi.mock("@/shared/api/foxers", () => ({
  fetchFoxerById: vi.fn(async () => api.foxer),
}));
// The Foxer's days off (#453) are a query; these tests are about the cards.
vi.mock("@/shared/hooks/useAvailability", () => ({
  useFoxerUnavailableDates: () => ({ data: undefined }),
}));

// Sending isn't exercised here; the form only needs the mutation to exist.
vi.mock("@/features/match/hooks/useMatchRequests", () => ({
  useSubmitMatchRequest: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useMyPlaces: () => ({ data: [], isLoading: false, isError: false }),
}));

import MatchConfig from "@/features/match/components/MatchConfig";

const foxer = (overrides: Partial<Foxer> = {}): Foxer => ({
  id: "fox-1",
  name: "Ana Reyes",
  roleType: ["providerFoxer"],
  createdAt: "2026-11-01T00:00:00Z",
  services: [],
  ...overrides,
});

const fetchTemplate = vi.fn(async (id: string) => ({
  id,
  name: "Garden Wedding",
  description: "Romantic garden wedding.",
  category: "wedding",
  images: [],
  templateVenues: [],
  templateServices: [],
  templateAssets: [],
}));

/**
 * On /match/[foxerId], a Provider's service cards said "View Details" on hover
 * but opened nothing: the click handler only knew templates, venues and gear.
 */
describe("Match page View Details", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  // app#445: only Event Foxers take match requests; a Provider's services
  // aren't offered as one.
  it("doesn't offer a Provider's services as a match request", async () => {
    api.foxer = foxer({
      services: [
        {
          id: "svc-1",
          name: "Dessert Buffet",
          category: "catering",
          price: 5000,
          billingRate: "per_event",
          tags: [],
          description: "Cakes, pastries and a chocolate fountain.",
          images: [{ url: "https://example.com/buffet.jpg" }],
        },
      ],
    });
    render(<MatchConfig fetchTemplate={fetchTemplate} />);

    expect(
      await screen.findByText(/Match requests go to Event Foxers/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Dessert Buffet/ }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /your idea/ }),
    ).not.toBeInTheDocument();
  });

  // app#470: the Logistics step's guest count box grows with the number.
  it("widens the guest count box for a bigger number", async () => {
    api.foxer = foxer({
      roleType: ["eventFoxer"],
      eventTemplates: [
        {
          id: "tmpl-1",
          name: "Garden Wedding",
          category: "wedding",
          images: [],
        },
      ],
    });
    render(<MatchConfig fetchTemplate={fetchTemplate} />);
    fireEvent.click(
      await screen.findByRole("button", { name: /my own idea in mind/ }),
    );

    const box = await screen.findByRole("textbox", {
      name: "Number of guests",
    });
    const width = () => parseFloat(box.style.width);
    const small = width();

    fireEvent.change(box, { target: { value: "1250" } });
    expect(box).toHaveValue("1250");
    expect(width()).toBe(6); // 4 digits + room on each side, in ch
    expect(width()).toBeGreaterThan(small);

    // The + and − buttons still change it.
    fireEvent.click(screen.getByRole("button", { name: "add" }));
    expect(box).toHaveValue("1251");
  });

  it("links an Event Foxer's package to the package page", async () => {
    api.foxer = foxer({
      name: "Rafael Gonzales",
      roleType: ["eventFoxer"],
      eventTemplates: [
        {
          id: "tmpl-1",
          name: "Garden Wedding",
          category: "wedding",
          images: [],
        },
      ],
    });
    render(<MatchConfig fetchTemplate={fetchTemplate} />);

    fireEvent.click(
      await screen.findByRole("button", { name: /Garden Wedding/ }),
    );

    expect(
      await screen.findByRole("link", { name: /See full details/ }),
    ).toHaveAttribute("href", "/event/tmpl-1");
    expect(fetchTemplate).toHaveBeenCalledWith("tmpl-1");
  });

  // app#445: gear isn't a match request style; the Event Foxer's own idea
  // path stays.
  it("doesn't offer an Event Foxer's gear as a style", async () => {
    api.foxer = foxer({
      name: "Jahziel",
      roleType: ["eventFoxer"],
      assets: [
        {
          id: "gear-1",
          name: "Cold Spark Machine",
          category: "effects",
          price: 3000,
          billingRate: "per_day",
          images: [],
        },
      ],
    });
    render(<MatchConfig fetchTemplate={fetchTemplate} />);

    expect(
      await screen.findByRole("button", { name: "Tell Jahziel your idea" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Cold Spark Machine/ }),
    ).not.toBeInTheDocument();
  });

  it("offers no dead card when the Foxer has listed nothing", async () => {
    api.foxer = foxer({ name: "Jahziel", roleType: ["eventFoxer"] });
    render(<MatchConfig fetchTemplate={fetchTemplate} />);

    expect(
      await screen.findByRole("button", { name: "Tell Jahziel your idea" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("View Details")).not.toBeInTheDocument();
    expect(screen.queryByText("Jahziel's Package")).not.toBeInTheDocument();
  });
});
