import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

import { VenuesMapPageClient } from "../VenuesMapPageClient";
import {
  fetchVenuesByViewport,
  fetchVenuesNear,
} from "@/features/venue/api/venues";
import { toast } from "sonner";

/**
 * WUIX-03 (app#594): the Venue Map says why a list is empty and how to
 * recover: a load failure is not "no venues here", a search that matches
 * nothing can be cleared, location errors suggest a city search, and a
 * venue can be selected from the keyboard.
 */

let mapProps: any = null;

vi.mock("@/shared/components/ui/VenuesMap", () => ({
  CATEGORY_COLORS: {},
  CATEGORY_LABELS: {},
  VenuesMap: (props: any) => {
    mapProps = props;
    return null;
  },
}));
vi.mock("@/features/venue/api/venues", () => ({
  fetchVenuesByViewport: vi.fn(),
  fetchVenuesNear: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));
vi.mock("next/image", () => ({ default: () => null }));
vi.mock("next/link", () => ({
  default: ({ href, children, onClick, className }: any) => (
    <a href={href} onClick={onClick} className={className}>
      {children}
    </a>
  ),
}));
vi.mock("@/shared/components/ui/Money", () => ({ Money: () => null }));
vi.mock("@/shared/components/ui/BackButton", () => ({ BackButton: () => null }));
vi.mock("@/shared/components/ui/ProductTour", () => ({ ProductTour: () => null }));
vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

const byViewport = vi.mocked(fetchVenuesByViewport);

const venues = (n: number) =>
  Array.from({ length: n }, (_, i) => ({
    id: `v-${i + 1}`,
    title: `Venue ${i + 1}`,
    lat: 14,
    lng: 121,
  }));

const VIEW = { north: 15, south: 14, east: 122, west: 121 };

function moveMap() {
  act(() => {
    mapProps.onViewportChange(VIEW, { reason: "user" });
  });
}

beforeEach(() => {
  mapProps = null;
  byViewport.mockReset();
  vi.mocked(fetchVenuesNear).mockReset();
  vi.mocked(toast.error).mockClear();
  Element.prototype.scrollTo = vi.fn();
  Element.prototype.scrollIntoView = vi.fn();
});

describe("Venue Map states", () => {
  it("shows a load error with Try again, not 'no venues here', when loading fails", async () => {
    byViewport.mockRejectedValue(new Error("offline"));
    render(<VenuesMapPageClient venues={[]} />);
    moveMap();

    expect(
      await screen.findByText(/couldn't load venues for this area/i, {}, { timeout: 2000 }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/no venues in this screen area/i)).toBeNull();

    byViewport.mockImplementation(async (q: any) => ({
      venues: q.limit === 12 ? venues(2) : [],
      total: 2,
    }));
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Venue 1", {}, { timeout: 2000 })).toBeInTheDocument();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("keeps the venues shown and offers a retry when a refresh fails", async () => {
    byViewport.mockImplementation(async (q: any) => ({
      venues: q.limit === 12 ? venues(2) : [],
      total: 2,
    }));
    render(<VenuesMapPageClient venues={[]} />);
    moveMap();
    await screen.findByText("Venue 1", {}, { timeout: 2000 });

    byViewport.mockRejectedValue(new Error("offline"));
    moveMap();
    expect(
      await screen.findByText(/couldn't refresh venues/i, {}, { timeout: 2000 }),
    ).toBeInTheDocument();
    expect(screen.getByText("Venue 1")).toBeInTheDocument();
  });

  it("names the search when it matches nothing, and clears it", async () => {
    byViewport.mockResolvedValue({ venues: [], total: 0 } as any);
    render(<VenuesMapPageClient venues={[]} />);
    moveMap();
    fireEvent.change(screen.getByRole("textbox", { name: "Search venues or location" }), {
      target: { value: "zzz" },
    });

    expect(
      await screen.findByText(/no venues match .zzz. here/i, {}, { timeout: 3000 }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(screen.getByRole("textbox", { name: "Search venues or location" })).toHaveValue("");
  });

  it("suggests a city search when location is blocked", () => {
    const getCurrentPosition = vi.fn((_ok: any, fail: any) =>
      fail({ code: 1, PERMISSION_DENIED: 1 }),
    );
    Object.defineProperty(navigator, "geolocation", {
      value: { getCurrentPosition },
      configurable: true,
    });
    byViewport.mockResolvedValue({ venues: [], total: 0 } as any);
    render(<VenuesMapPageClient venues={[]} />);

    fireEvent.click(screen.getByRole("button", { name: "Venues near me" }));
    expect(toast.error).toHaveBeenCalledWith(
      expect.stringMatching(/allow it in your browser.*search for a city/i),
    );
  });

  it("selects a venue from the keyboard via its name button, in step with the map", async () => {
    byViewport.mockImplementation(async (q: any) => ({
      venues: q.limit === 12 ? venues(2) : [],
      total: 2,
    }));
    render(<VenuesMapPageClient venues={[]} />);
    moveMap();
    const name = await screen.findByRole("button", { name: "Venue 1" }, { timeout: 2000 });
    expect(name).toHaveAttribute("aria-pressed", "false");

    fireEvent.click(name);
    await waitFor(() => expect(name).toHaveAttribute("aria-pressed", "true"));
    expect(mapProps.selectedVenueId).toBe("v-1");

    fireEvent.click(name);
    await waitFor(() => expect(name).toHaveAttribute("aria-pressed", "false"));
  });
});
