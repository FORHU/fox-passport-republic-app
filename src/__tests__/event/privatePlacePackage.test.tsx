import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

/** app#605: a package held at the host's own Place, in public and in the editor. */

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/shared/hooks/useFavorites", () => ({
  useFavorites: () => ({ isFavorited: () => false, toggleFavorite: vi.fn() }),
}));
vi.mock("@/features/event/hooks/useBookingOpening", () => ({
  useBookingOpening: () => ({ notice: null, notOpenYet: false }),
}));
vi.mock("@/shared/hooks/usePlaces", () => ({
  useMyPlaces: () => ({
    data: [{ id: "p1", name: "Our garden", city: "Makati" }],
  }),
}));
vi.mock("@/shared/components/ui/LocationMap", () => ({
  LocationMap: () => null,
}));

import MobileEventDetail from "@/features/event/components/MobileEventDetail";
import { HeldAtPlaceNote } from "@/features/event/components/event-builder/HeldAtPlaceNote";
import { EventVenueOverview } from "@/app/event/[eventId]/_components/EventVenueOverview";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";

const NOTE = /host's own place\. Confirmed guests get the exact address/i;

describe("a package at the host's own Place", () => {
  beforeEach(() => useEventBuilderStore.setState({ placeId: null }));

  it("names the place on phones and says who gets the address", () => {
    render(
      <MobileEventDetail
        event={{ id: "t1", name: "Lunch", targetCity: "Makati" }}
        location="Our garden · Makati"
        atPrivatePlace
      />,
    );
    expect(screen.getByText(/Our garden · Makati/)).toBeVisible();
    expect(screen.getByText(NOTE)).toBeVisible();
  });

  it("says the same on the desktop page, and not for a venue", () => {
    const { rerender } = render(
      <EventVenueOverview location="Our garden · Makati" atPrivatePlace />,
    );
    expect(screen.getByText(NOTE)).toBeVisible();
    rerender(<EventVenueOverview location="Sky Hall · Makati" />);
    expect(screen.queryByText(NOTE)).toBeNull();
  });

  it("says which place in the editor, and nothing without one", () => {
    const { container, rerender } = render(<HeldAtPlaceNote />);
    expect(container).toBeEmptyDOMElement();
    useEventBuilderStore.setState({ placeId: "p1" });
    rerender(<HeldAtPlaceNote />);
    expect(screen.getByText("Our garden · Makati")).toBeVisible();
  });
});
