import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";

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
    data: [
      { id: "p1", name: "Our garden", city: "Makati", archived: false },
      { id: "p2", name: "Old house", city: "Pasig", archived: true },
    ],
  }),
}));
vi.mock("@/shared/components/ui/LocationMap", () => ({
  LocationMap: () => null,
}));

import MobileEventDetail from "@/features/event/components/MobileEventDetail";
import { PackagePlaceSection } from "@/features/event/components/event-builder/PackagePlaceSection";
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

  it("offers the host's places, and a way back to a venue", () => {
    const onSelect = vi.fn();
    const { rerender } = render(
      <PackagePlaceSection placeId={null} onSelect={onSelect} />,
    );
    expect(screen.queryByText("Use a venue instead")).toBeNull();
    fireEvent.click(screen.getByRole("radio", { name: /Our garden/ }));
    expect(onSelect).toHaveBeenCalledWith("p1");

    rerender(<PackagePlaceSection placeId="p1" onSelect={onSelect} />);
    expect(screen.getByRole("radio", { name: /Our garden/ })).toBeChecked();
    fireEvent.click(screen.getByText("Use a venue instead"));
    expect(onSelect).toHaveBeenLastCalledWith(null);
  });

  it("says when the package is at a place its host removed", () => {
    render(<PackagePlaceSection placeId="p2" onSelect={vi.fn()} />);
    expect(screen.getByRole("status")).toHaveTextContent("Old house");
  });
});
