import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";

/**
 * The package page on phones (app#608): it says what the desktop page says,
 * and only the layout on screen loads a map.
 */

vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (pick?: (s: { user: null }) => unknown) =>
    pick ? pick({ user: null }) : { user: null },
}));
vi.mock("@/shared/hooks/useFavorites", () => ({
  useFavorites: () => ({ isFavorited: () => false, toggleFavorite: vi.fn() }),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), back: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/event/t1",
}));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("@tanstack/react-query", () => ({
  useQuery: () => ({ data: undefined }),
}));
vi.mock("@/features/event/hooks/useBookingOpening", () => ({
  useBookingOpening: () => ({ notice: null, notOpenYet: false }),
}));
vi.mock("../../_hooks/useApproximateMapCenter", () => ({
  useApproximateMapCenter: () => null,
}));
vi.mock("@/shared/components/ui/LocationMap", () => ({
  LocationMap: () => <div data-testid="map" />,
}));
vi.mock("@/shared/components/ui/Money", () => ({
  Money: ({ amount }: { amount: number }) => <>PHP {amount}</>,
}));
const { stub } = vi.hoisted(() => ({ stub: () => null }));
vi.mock("../CustomExperienceBuilderModal", () => ({
  CustomExperienceBuilderModal: stub,
}));
vi.mock("../EventGallery", () => ({ EventGallery: stub }));
vi.mock("../EventShareModal", () => ({ EventShareModal: stub }));
vi.mock("@/features/messages/components/MessageButton", () => ({
  default: stub,
}));
vi.mock("@/features/event/components/EventPaymentPanel", () => ({
  EventPaymentPanel: stub,
}));
vi.mock("@/features/event/components/EventLineItemsPanel", () => ({
  EventLineItemsPanel: stub,
}));
vi.mock("@/features/partnership/components/ProposePartnershipModal", () => ({
  default: stub,
}));

import { EventDetailView } from "../EventDetailView";

const ADDRESS_NOTE = /host's own place\. Confirmed guests get the exact/i;

function renderPage(
  width: number,
  site: Record<string, unknown> = { templateVenues: [{ venue: { id: "v1" } }] },
) {
  window.matchMedia = ((query: string) => ({
    matches: width >= Number(/min-width: (\d+)px/.exec(query)?.[1] ?? 0),
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })) as unknown as typeof window.matchMedia;
  const { container } = render(
    <EventDetailView
      eventId="t1"
      template={{
        id: "t1",
        name: "Garden lunch",
        description: "A slow lunch under the trees.",
        estimatedTotal: 1000,
        cancellationPolicyId: "cp1",
        owner: { id: "o1", name: "Ana" },
        images: [],
        ...site,
      }}
      price={1000}
      platformFee={null}
      inclusions={[
        { name: "Catering", icon: "restaurant", desc: "Set menu" },
        { name: "Photo booth", icon: "camera", desc: "", status: "awaiting" },
      ]}
      cancellationPolicy={{ name: "Flexible", description: "Full refund." }}
      eventDate={null}
      location="Sky Hall · Makati"
      mapLat={14.5}
      mapLng={121}
    />,
  );
  const phone = container.querySelector<HTMLElement>(".lg\\:hidden")!;
  const desktop = container.querySelector<HTMLElement>(".lg\\:contents")!;
  return { phone, desktop };
}

describe("the package page on phones", () => {
  beforeEach(() => vi.clearAllMocks());

  it("shows the contents, description, place and cancellation policy", () => {
    const { phone } = renderPage(390);
    const page = within(phone);
    expect(page.getByText("Catering")).toBeInTheDocument();
    expect(page.getByText("Awaiting confirmation")).toBeInTheDocument();
    expect(page.getByText("A slow lunch under the trees.")).toBeInTheDocument();
    expect(page.getByText("Where you'll be")).toBeInTheDocument();
    expect(page.getByText("Flexible")).toBeInTheDocument();
    expect(page.getByText("Full refund.")).toBeInTheDocument();
    expect(page.getByRole("button", { name: "Reserve" })).toBeEnabled();
  });

  it("loads one map: the one on screen", () => {
    const small = renderPage(390);
    expect(within(small.phone).getAllByTestId("map")).toHaveLength(1);
    expect(within(small.desktop).queryByTestId("map")).toBeNull();
  });

  it("leaves the map to the desktop page on a wide screen", () => {
    const wide = renderPage(1280);
    expect(within(wide.phone).queryByTestId("map")).toBeNull();
    expect(within(wide.desktop).getAllByTestId("map")).toHaveLength(1);
  });

  it("says a private place's address is kept for confirmed guests", () => {
    const { phone } = renderPage(390, { place: { name: "Our garden" } });
    expect(within(phone).getAllByText(ADDRESS_NOTE)).toHaveLength(1);
    expect(screen.queryByText(/street/i)).toBeNull();
  });
});
