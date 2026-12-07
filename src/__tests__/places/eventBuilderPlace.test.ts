import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";

/**
 * app#444: a package can be held at one of the host's own Places instead of
 * a venue (API api#520). Never both: choosing one takes the other out, and
 * publishing removes any venue line before `PUT /event-templates/:id/place`.
 */

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));
vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn(), info: vi.fn() },
}));
vi.mock("@/shared/hooks/useFileUpload", () => ({
  useFileUpload: () => ({ uploadFile: vi.fn() }),
}));
vi.mock("@/shared/api/venue-affiliations", () => ({
  fetchMyAffiliations: vi.fn(async () => ({
    asEventFoxer: [],
    asVenueMayor: [],
  })),
}));

import { useEventBuilder } from "@/features/event/hooks/useEventBuilder";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import type { ResourceItem } from "@/features/event/data/eventBuilderData";

const venue = {
  id: "v1",
  name: "Garden Hall",
  icon: "apartment",
  cost: 5000,
  resourceType: "venue",
} as unknown as ResourceItem;

beforeEach(() => {
  vi.clearAllMocks();
  useEventBuilderStore.getState().reset();
  api.get.mockImplementation(async (url: string) => {
    if (url === "/event-templates/t1") {
      return {
        data: { template: { templateVenues: [{ venueId: "v1" }] } },
      };
    }
    return { data: { venues: [], data: [] } };
  });
  api.post.mockImplementation(async (url: string) =>
    url === "/event-templates"
      ? { data: { template: { id: "t1", placeId: null } } }
      : { data: {} },
  );
  api.put.mockResolvedValue({ data: {} });
  api.delete.mockResolvedValue({ data: {} });
});

describe("Event Studio: a package at one of your places", () => {
  it("a chosen place counts as the package's location", () => {
    const { result } = renderHook(() => useEventBuilder());
    const row = () =>
      result.current.blueprintHealth.items.find((i) => i.id === "venue");
    expect(row()?.met).toBe(false);
    act(() => result.current.selectPlace("p1"));
    expect(row()?.met).toBe(true);
  });

  it("choosing a place takes the venue out, and adding a venue clears the place", () => {
    const { result } = renderHook(() => useEventBuilder());
    act(() => {
      result.current.addResourceToCore(venue);
    });
    expect(useEventBuilderStore.getState().baseItems).toHaveLength(1);

    act(() => result.current.selectPlace("p1"));
    expect(useEventBuilderStore.getState().baseItems).toHaveLength(0);
    expect(useEventBuilderStore.getState().placeId).toBe("p1");

    act(() => {
      result.current.addResourceToCore(venue);
    });
    expect(useEventBuilderStore.getState().placeId).toBeNull();
  });

  it("publishes at the place: removes any venue line, then sets the place", async () => {
    useEventBuilderStore.setState({
      eventTitle: "Garden party",
      category: "Social",
      placeId: "p1",
    });
    const { result } = renderHook(() => useEventBuilder());
    await act(async () => {
      await result.current.handlePublish();
    });

    expect(api.post).toHaveBeenCalledWith(
      "/event-templates",
      expect.objectContaining({ name: "Garden party" }),
    );
    expect(api.delete).toHaveBeenCalledWith("/event-templates/t1/venues/v1");
    expect(api.put).toHaveBeenCalledWith("/event-templates/t1/place", {
      placeId: "p1",
    });
    expect(api.post).not.toHaveBeenCalledWith(
      "/event-templates/t1/venues",
      expect.anything(),
    );
    const deleteOrder = api.delete.mock.invocationCallOrder[0];
    const putOrder = api.put.mock.invocationCallOrder.at(-1)!;
    expect(deleteOrder).toBeLessThan(putOrder);
  });

  it("still refuses to publish with neither a venue nor a place", async () => {
    useEventBuilderStore.setState({
      eventTitle: "No where",
      category: "Social",
    });
    const { result } = renderHook(() => useEventBuilder());
    await act(async () => {
      await result.current.handlePublish();
    });
    expect(api.post).not.toHaveBeenCalledWith(
      "/event-templates",
      expect.anything(),
    );
  });
});
