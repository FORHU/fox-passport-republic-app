import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

/**
 * A venue heart says where the venue went, once the API confirms (app#603):
 * "Saved to wishlist" or "Removed from wishlist". Nothing is said before the
 * save succeeds, so a failure only shows the hook's error toast.
 */

const toast = vi.hoisted(() => ({ success: vi.fn(), error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const favorites = vi.hoisted(() => ({
  saved: false,
  toggleFavorite: vi.fn(),
}));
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

/** The options the heart passed to `toggleFavorite`. */
const lastOptions = () =>
  favorites.toggleFavorite.mock.calls.at(-1)?.[1] as
    { onSuccess?: () => void } | undefined;

describe.each([
  ["VenueCard", () => render(<VenueCard venue={venue} />)],
  ["MobileVenueDetail", () => render(<MobileVenueDetail venue={venue} />)],
])("%s heart feedback", (_name, renderIt) => {
  beforeEach(() => vi.clearAllMocks());

  it('says "Saved to wishlist" only after the save succeeds', () => {
    favorites.saved = false;
    renderIt();
    fireEvent.click(screen.getByRole("button", { name: "Add to wishlist" }));

    expect(favorites.toggleFavorite).toHaveBeenCalledWith("v1", {
      onSuccess: expect.any(Function),
    });
    expect(toast.success).not.toHaveBeenCalled();

    lastOptions()?.onSuccess?.();
    expect(toast.success).toHaveBeenCalledWith("Saved to wishlist");
  });

  it('says "Removed from wishlist" after a saved venue is removed', () => {
    favorites.saved = true;
    renderIt();
    fireEvent.click(
      screen.getByRole("button", { name: "Remove from wishlist" }),
    );

    lastOptions()?.onSuccess?.();
    expect(toast.success).toHaveBeenCalledWith("Removed from wishlist");
  });
});
