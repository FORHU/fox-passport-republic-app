import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";

/**
 * The venue heart uses the same name as the rest of the app (app#601):
 * saved venues live in Wishlists, so the heart says "wishlist", never
 * "favorites".
 */

const favorites = vi.hoisted(() => ({ saved: false, toggleFavorite: vi.fn() }));
vi.mock("@/shared/hooks/useFavorites", () => ({
  useFavorites: () => ({
    isFavorited: () => favorites.saved,
    toggleFavorite: favorites.toggleFavorite,
    isToggling: false,
  }),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));

import { VenueCard } from "@/features/venue/components/VenueCard";
import MobileVenueDetail from "@/features/venue/components/MobileVenueDetail";

const venue = {
  id: "v1",
  name: "Villa",
  images: ["https://example.com/villa.jpg"],
  category: "Garden",
} as unknown as Parameters<typeof VenueCard>[0]["venue"];

describe.each([
  ["VenueCard", () => render(<VenueCard venue={venue} />)],
  ["MobileVenueDetail", () => render(<MobileVenueDetail venue={venue} />)],
])("%s heart", (_name, renderIt) => {
  beforeEach(() => vi.clearAllMocks());

  it('says "Add to wishlist" when the venue is not saved', () => {
    favorites.saved = false;
    renderIt();
    expect(
      screen.getByRole("button", { name: "Add to wishlist" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /favorites/i })).toBeNull();
  });

  it('says "Remove from wishlist" once saved', () => {
    favorites.saved = true;
    renderIt();
    expect(
      screen.getByRole("button", { name: "Remove from wishlist" }),
    ).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /favorites/i })).toBeNull();
  });
});
