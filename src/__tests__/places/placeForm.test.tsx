import { describe, it, expect, beforeEach, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/**
 * app#444: Places can be added on the web. The province and city come from
 * the API's list; the pin from the address, else the city.
 */

const createPlace = vi.hoisted(() => vi.fn());
const listMyPlaces = vi.hoisted(() => vi.fn());
vi.mock("@/shared/api/places", () => ({ createPlace, listMyPlaces }));

const geocodePlace = vi.hoisted(() => vi.fn());
vi.mock("@/shared/lib/geocoding", () => ({ geocodePlace }));

// The cascading selects are tested on their own; here they just report a
// province and city from the list.
vi.mock("@/shared/components/ui/CascadingLocationFields", () => ({
  CascadingLocationFields: ({ onChange }: any) => (
    <button
      type="button"
      onClick={() =>
        onChange(
          { country: "Philippines", state: "Cavite", city: "City of Tagaytay" },
          { countryCode: "PH" },
        )
      }
    >
      pick Tagaytay
    </button>
  ),
}));

import { PlaceForm } from "@/shared/components/places/PlaceForm";
import { PlaceChooser } from "@/shared/components/places/PlaceChooser";

const wrap = (ui: React.ReactElement) =>
  render(
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>,
  );

const fill = () => {
  fireEvent.change(screen.getByLabelText("Name"), {
    target: { value: "Our garden" },
  });
  fireEvent.change(screen.getByLabelText("Street address"), {
    target: { value: "1 Ridge Road" },
  });
  fireEvent.click(screen.getByText("pick Tagaytay"));
};

const saved = {
  type: "place",
  id: "p9",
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

beforeEach(() => {
  vi.clearAllMocks();
  listMyPlaces.mockResolvedValue([]);
});

describe("PlaceForm", () => {
  it("saves the place with the address's map pin", async () => {
    geocodePlace.mockResolvedValueOnce({ center: [120.9, 14.1] });
    createPlace.mockResolvedValue(saved);
    const onCreated = vi.fn();
    wrap(<PlaceForm onCreated={onCreated} />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Save place" }));

    await waitFor(() => expect(onCreated).toHaveBeenCalledWith(saved));
    expect(createPlace).toHaveBeenCalledWith({
      name: "Our garden",
      addressLine: "1 Ridge Road",
      city: "City of Tagaytay",
      state: "Cavite",
      country: "Philippines",
      lat: 14.1,
      lng: 120.9,
    });
  });

  it("falls back to the city's pin, and says so when neither is found", async () => {
    geocodePlace.mockResolvedValue(null);
    wrap(<PlaceForm />);
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Save place" }));
    expect(
      await screen.findByText(/couldn't find that address on the map/i),
    ).toBeTruthy();
    expect(geocodePlace).toHaveBeenCalledTimes(2);
    expect(createPlace).not.toHaveBeenCalled();
  });

  it("says the name is public, and shows why the API refused one (api#840)", async () => {
    geocodePlace.mockResolvedValueOnce({ center: [120.9, 14.1] });
    const message = "Leave the street address out of the place's name.";
    createPlace.mockRejectedValue({
      response: { status: 400, data: { code: "PLACE_NAME_ADDRESS", message } },
    });
    wrap(<PlaceForm />);
    expect(screen.getByText(/everyone can see the name/i)).toBeTruthy();
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Save place" }));
    expect((await screen.findByRole("alert")).textContent).toBe(message);
  });

  it("can't be sent before name, address, province and city are in", () => {
    wrap(<PlaceForm />);
    expect(
      (screen.getByRole("button", { name: "Save place" }) as HTMLButtonElement)
        .disabled,
    ).toBe(true);
  });
});

describe("PlaceChooser", () => {
  it("with no places, adds one and chooses it at once", async () => {
    geocodePlace.mockResolvedValueOnce({ center: [120.9, 14.1] });
    createPlace.mockResolvedValue(saved);
    const onChange = vi.fn();
    wrap(<PlaceChooser value={null} onChange={onChange} />);

    fireEvent.click(
      await screen.findByRole("button", { name: "+ Add a place" }),
    );
    fill();
    fireEvent.click(screen.getByRole("button", { name: "Save place" }));
    await waitFor(() => expect(onChange).toHaveBeenCalledWith("p9"));
  });

  it("offers live places only", async () => {
    listMyPlaces.mockResolvedValue([
      saved,
      { ...saved, id: "old", name: "Old flat", archived: true },
    ]);
    wrap(<PlaceChooser value={null} onChange={vi.fn()} />);
    expect(
      await screen.findByRole("radio", { name: /Our garden/ }),
    ).toBeTruthy();
    expect(screen.queryByRole("radio", { name: /Old flat/ })).toBeNull();
  });
});
