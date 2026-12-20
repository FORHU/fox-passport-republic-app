import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";
import api from "@/shared/lib/axios";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import { NewPinPrompt } from "@/features/event/components/event-builder/NewPinPrompt";
import { needsPin, saveChosenPin } from "./newPin";

vi.mock("@/shared/lib/axios", () => ({
  default: { get: vi.fn(), put: vi.fn() },
}));

const store = () => useEventBuilderStore.getState();
const answer = (needsNewPin?: boolean) =>
  vi
    .mocked(api.get)
    .mockResolvedValue({ data: { template: { id: "t1", needsNewPin } } });

describe("a package that leaves a private Place", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    store().reset();
    answer(true);
  });

  it("forgets the pin it held, and has none after leaving", async () => {
    store().setLat(14.1153);
    store().setLng(120.9621);
    store().setPlaceId("home");
    expect([store().lat, store().lng]).toEqual([null, null]);
    expect(needsPin(store())).toBe(false);

    store().setPlaceId(null);
    expect([store().lat, store().lng]).toEqual([null, null]);
    expect(needsPin(store())).toBe(true);
    await saveChosenPin("t1", store());
    expect(api.put).not.toHaveBeenCalled();
  });

  it("never sends a pin an older saved draft still holds", async () => {
    // Saved by a version without `pinChosen`.
    useEventBuilderStore.setState({ lat: 14.1153, lng: 120.9621 });
    await saveChosenPin("t1", store());
    expect(api.put).not.toHaveBeenCalled();
  });

  it("sends the pin the host chose, confirmed, only off the Place and when asked", async () => {
    store().setPlaceId("home");
    store().choosePin(14.5995, 120.9842);
    await saveChosenPin("t1", store());
    expect(api.put).not.toHaveBeenCalled();

    store().setPlaceId(null);
    // An API that doesn't ask for one would refuse the unknown field.
    answer(undefined);
    await saveChosenPin("t1", store());
    expect(api.put).not.toHaveBeenCalled();

    answer(true);
    await saveChosenPin("t1", store());
    expect(api.put).toHaveBeenCalledWith("/event-templates/t1", {
      lat: 14.5995,
      lng: 120.9842,
      confirmPin: true,
    });
  });

  it("going back to a Place drops the choice", () => {
    store().askForPin();
    store().choosePin(14.5995, 120.9842);
    store().setPlaceId("home");
    store().setPlaceId(null);
    expect(needsPin(store())).toBe(true);
  });

  it("asks, and takes the venue's location only when tapped", () => {
    const { rerender } = render(<NewPinPrompt />);
    expect(screen.queryByText("Choose a new map pin")).toBeNull();

    act(() => store().askForPin());
    rerender(<NewPinPrompt />);
    expect(screen.getByText("Choose a new map pin")).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();

    act(() =>
      store().addBaseItem({
        id: "v1",
        name: "Grand Hall",
        cost: 1,
        icon: "location_city",
        desc: "",
        resourceType: "venue",
        lat: 14.6,
        lng: 121,
      }),
    );
    rerender(<NewPinPrompt />);
    expect(store().lat).toBeNull();
    fireEvent.click(
      screen.getByRole("button", { name: "Use Grand Hall's location" }),
    );
    expect([store().lat, store().lng, needsPin(store())]).toEqual([
      14.6,
      121,
      false,
    ]);
    expect(screen.getByRole("status")).toHaveTextContent("New map pin chosen");
  });
});
