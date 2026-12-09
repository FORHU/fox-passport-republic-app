import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { EventDetailView } from "../EventDetailView";

/**
 * The event page header (app#468): saving is "Add to wishlist", and "Propose
 * Partnership" is offered only to someone who may propose one. The API grants
 * `partnership:propose` to investors alone, so other Citizens and signed-out
 * visitors don't see it.
 */

const auth = vi.hoisted(() => ({ user: null as unknown }));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: () => ({ user: auth.user }),
}));

const favorites = vi.hoisted(() => ({ saved: false }));
vi.mock("@/shared/hooks/useFavorites", () => ({
  useFavorites: () => ({
    isFavorited: () => favorites.saved,
    toggleFavorite: vi.fn(),
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/event/tmpl-1",
}));
vi.mock("next/image", () => ({
  default: (props: { alt: string }) => <span>{props.alt}</span>,
}));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: undefined }),
}));
vi.mock("../../_hooks/useApproximateMapCenter", () => ({
  useApproximateMapCenter: () => null,
}));

// The page's sections aren't what this test is about.
const { stub } = vi.hoisted(() => ({ stub: () => null }));
vi.mock("@/features/event/components/MobileEventDetail", () => ({
  default: stub,
}));
vi.mock("../CustomExperienceBuilderModal", () => ({
  CustomExperienceBuilderModal: stub,
}));
vi.mock("../EventGallery", () => ({ EventGallery: stub }));
vi.mock("../EventHostCard", () => ({ EventHostCard: stub }));
vi.mock("../EventInclusions", () => ({ EventInclusions: stub }));
vi.mock("../EventVenueOverview", () => ({ EventVenueOverview: stub }));
vi.mock("../EventBookingSidebar", () => ({ EventBookingSidebar: stub }));
vi.mock("../EventShareModal", () => ({ EventShareModal: stub }));
vi.mock("@/features/event/components/EventPaymentPanel", () => ({
  EventPaymentPanel: stub,
}));
vi.mock("@/features/event/components/EventLineItemsPanel", () => ({
  EventLineItemsPanel: stub,
}));
vi.mock("@/features/partnership/components/ProposePartnershipModal", () => ({
  default: stub,
}));

const template = {
  id: "tmpl-1",
  name: "Garden Wedding",
  images: [],
  templateVenues: [{ venue: { id: "v1", name: "Sky Hall" } }],
};

function renderPage() {
  return render(
    <EventDetailView
      eventId="tmpl-1"
      template={template}
      price={1000}
      platformFee={null}
      inclusions={[]}
      cancellationPolicy={null}
      eventDate={null}
      location={null}
      mapLat={null}
      mapLng={null}
    />,
  );
}

const propose = () =>
  screen.queryByRole("button", { name: /propose partnership/i });

describe("event page header (app#468)", () => {
  beforeEach(() => {
    auth.user = null;
    favorites.saved = false;
  });

  it('says "Add to wishlist", and "In your wishlist" once saved', () => {
    const { unmount } = renderPage();
    expect(
      screen.getByRole("button", { name: /add to wishlist/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/^\s*saved\s*$/i)).not.toBeInTheDocument();
    unmount();

    favorites.saved = true;
    renderPage();
    expect(
      screen.getByRole("button", { name: /in your wishlist/i }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("offers Propose Partnership to someone who may propose one", () => {
    auth.user = {
      id: "inv-1",
      roleType: ["investor"],
      permissions: ["partnership:propose"],
    };
    renderPage();
    expect(propose()).toBeInTheDocument();
  });

  it("doesn't offer it to other Citizens or signed-out visitors", () => {
    const { unmount } = renderPage();
    expect(propose()).not.toBeInTheDocument();
    unmount();

    auth.user = {
      id: "c-1",
      roleType: ["eventFoxer"],
      permissions: ["listing:create"],
    };
    renderPage();
    expect(propose()).not.toBeInTheDocument();
  });
});
