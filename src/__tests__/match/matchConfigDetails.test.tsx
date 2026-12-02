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

  it("opens a Provider's service, with a link to its page", async () => {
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

    fireEvent.click(
      await screen.findByRole("button", { name: /Dessert Buffet/ }),
    );

    expect(
      await screen.findByRole("link", { name: /See full details/ }),
    ).toHaveAttribute("href", "/booking/service/svc-1");
    expect(screen.getAllByText("Service").length).toBeGreaterThan(0);
    expect(screen.queryByText("Past Creation")).not.toBeInTheDocument();
    expect(fetchTemplate).not.toHaveBeenCalled();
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

  it("shows a Provider's gear when they have no services", async () => {
    api.foxer = foxer({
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

    fireEvent.click(
      await screen.findByRole("button", { name: /Cold Spark Machine/ }),
    );

    expect(
      await screen.findByRole("link", { name: /See full details/ }),
    ).toHaveAttribute("href", "/booking/asset/gear-1");
  });

  it("offers no dead card when the Foxer has listed nothing", async () => {
    api.foxer = foxer({ name: "Jahziel" });
    render(<MatchConfig fetchTemplate={fetchTemplate} />);

    expect(
      await screen.findByRole("button", { name: "Tell Jahziel your idea" }),
    ).toBeInTheDocument();
    expect(screen.queryByText("View Details")).not.toBeInTheDocument();
    expect(screen.queryByText("Jahziel's Package")).not.toBeInTheDocument();
  });
});
