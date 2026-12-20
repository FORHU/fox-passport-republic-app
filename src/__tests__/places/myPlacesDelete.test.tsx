import { describe, it, expect, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * api#641: My places can delete a place. An unused place is deleted with its
 * address; one that something uses is only archived, and the page says so.
 */

const listMyPlaces = vi.hoisted(() => vi.fn());
const deletePlace = vi.hoisted(() => vi.fn());
const createPlace = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ back: vi.fn() }) }));
vi.mock("@/shared/api/places", () => ({
  listMyPlaces,
  deletePlace,
  createPlace,
}));
vi.mock("@/shared/components/places/PlaceForm", () => ({
  PlaceForm: () => null,
}));

import { MyPlacesClient } from "@/shared/components/places/MyPlacesClient";

const garden = {
  type: "place",
  id: "p1",
  name: "Our garden",
  city: "City of Tagaytay",
  state: "Cavite",
  country: "Philippines",
  addressLine: "1 Ridge Road",
  lat: 14.1,
  lng: 120.9,
  notes: null,
  archived: false,
};

const wrap = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <MyPlacesClient />
    </QueryClientProvider>,
  );

describe("My places: description (app#603)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listMyPlaces.mockResolvedValue([]);
  });

  it("says these are places you own, not saved venues, and who sees the address", () => {
    wrap();
    const text = screen.getByText(/Places you own/);
    expect(text).toHaveTextContent(
      "Places you own, like your home, a garden or a rooftop, where an event can happen.",
    );
    expect(text).toHaveTextContent(
      "Venues you save with the heart aren't listed here.",
    );
    // Accurate about who else sees the address (owner decision 2026-12-19).
    expect(screen.queryByText(/Only you see/)).toBeNull();
    expect(
      screen.getByText(/exact address is shared only with people taking part/),
    ).toHaveTextContent(
      "its hosts, confirmed guests and assigned suppliers) and with FoxPassport reviewers when needed. Everyone else sees only its name and city.",
    );
    expect(screen.queryByRole("link", { name: /wishlist/i })).toBeNull();
  });
});

describe("My places: delete (api#641)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    listMyPlaces.mockResolvedValue([garden]);
  });

  it("asks first, and Keep it deletes nothing", async () => {
    wrap();
    fireEvent.click(await screen.findByLabelText("Delete Our garden"));
    expect(screen.getByText("Delete Our garden?")).toBeInTheDocument();
    fireEvent.click(screen.getByText("Keep it"));
    expect(deletePlace).not.toHaveBeenCalled();
    expect(screen.getByLabelText("Delete Our garden")).toBeInTheDocument();
  });

  it("deletes an unused place and says its address is gone", async () => {
    deletePlace.mockResolvedValue({ id: "p1", removed: true });
    wrap();
    fireEvent.click(await screen.findByLabelText("Delete Our garden"));
    listMyPlaces.mockResolvedValue([]);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    await waitFor(() => expect(deletePlace).toHaveBeenCalledWith("p1"));
    expect(
      await screen.findByText("Our garden was deleted, with its address."),
    ).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText("1 Ridge Road")).not.toBeInTheDocument(),
    );
  });

  it("says when a used place was only archived", async () => {
    deletePlace.mockResolvedValue({ id: "p1", removed: false });
    wrap();
    fireEvent.click(await screen.findByLabelText("Delete Our garden"));
    listMyPlaces.mockResolvedValue([{ ...garden, archived: true }]);
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(
      await screen.findByText(/removed from your list\. Its address is kept/),
    ).toBeInTheDocument();
  });

  it("shows an error when the delete fails", async () => {
    deletePlace.mockRejectedValue(new Error("network"));
    wrap();
    fireEvent.click(await screen.findByLabelText("Delete Our garden"));
    fireEvent.click(screen.getByRole("button", { name: "Delete" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Our garden couldn't be deleted. Please try again.",
    );
  });
});

describe("My places: loading, empty and error (app#605)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("loads again after a failure, without leaving the page", async () => {
    listMyPlaces.mockRejectedValueOnce(new Error("down"));
    listMyPlaces.mockResolvedValue([garden]);
    wrap();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Our garden")).toBeInTheDocument();
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says what deleting does before it happens", async () => {
    listMyPlaces.mockResolvedValue([garden]);
    wrap();
    fireEvent.click(
      await screen.findByRole("button", { name: "Delete Our garden" }),
    );
    expect(screen.getByText(/it only leaves your list/)).toBeInTheDocument();
    expect(deletePlace).not.toHaveBeenCalled();
  });

  it("says what a place is for when there is none", async () => {
    listMyPlaces.mockResolvedValue([]);
    wrap();
    expect(await screen.findByText("You have no places yet.")).toBeVisible();
    expect(screen.getByText(/choose it when you plan/)).toBeVisible();
  });
});
