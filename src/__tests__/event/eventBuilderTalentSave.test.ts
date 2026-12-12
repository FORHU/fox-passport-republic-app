import { describe, it, expect, beforeEach, vi } from "vitest";
import { act, renderHook, waitFor } from "@testing-library/react";

/**
 * app#469: Talent picks (DJ, photographer, band, MC) come from `/service`, so
 * saving the package must attach them as service lines. They used to be left
 * out of both Publish and the Preview save.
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

const venue: ResourceItem = {
  id: "v1",
  name: "Garden Hall",
  icon: "location_city",
  cost: 5000,
  desc: "",
  resourceType: "venue",
};
const dj: ResourceItem = {
  id: "s-dj",
  name: "DJ Night",
  icon: "music_note",
  cost: 8000,
  desc: "",
  resourceType: "talent",
  agreedPrice: 7000,
};
const catering: ResourceItem = {
  id: "s-cat",
  name: "Buffet",
  icon: "restaurant",
  cost: 9000,
  desc: "",
  resourceType: "service",
};

beforeEach(() => {
  vi.clearAllMocks();
  useEventBuilderStore.getState().reset();
  api.get.mockImplementation(async (url: string) => {
    if (url === "/event-templates/t1") {
      return { data: { template: { templateVenues: [] } } };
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

describe("Event Studio: Talent picks are saved", () => {
  it("Publish attaches Talent as a service line", async () => {
    useEventBuilderStore.setState({
      eventTitle: "Party",
      category: "Social",
      baseItems: [venue, dj, catering],
    });
    const { result } = renderHook(() => useEventBuilder());
    await act(async () => {
      await result.current.handlePublish();
    });

    expect(api.post).toHaveBeenCalledWith("/event-templates/t1/services", {
      serviceId: "s-dj",
      agreedPrice: 7000,
      isOptional: false,
    });
    expect(api.post).toHaveBeenCalledWith(
      "/event-templates/t1/services",
      expect.objectContaining({ serviceId: "s-cat" }),
    );
    expect(api.post).not.toHaveBeenCalledWith(
      "/event-templates/t1/assets",
      expect.objectContaining({ assetId: "s-dj" }),
    );
  });

  it("the Preview save attaches Talent as a service line", async () => {
    useEventBuilderStore.setState({
      eventTitle: "Party",
      category: "Social",
      baseItems: [venue, dj],
    });
    const { result } = renderHook(() => useEventBuilder());
    await act(async () => {
      await result.current.handleSaveDraft({
        silent: true,
        syncInclusions: true,
      });
    });

    expect(api.post).toHaveBeenCalledWith("/event-templates/t1/services", {
      serviceId: "s-dj",
      agreedPrice: 7000,
      isOptional: false,
    });
  });

  it("loads who supplies each listing, and search finds it by them", async () => {
    api.get.mockImplementation(async (url: string) => {
      if (url === "/service") {
        return {
          data: {
            services: [
              {
                id: "s9",
                name: "Wedding photos",
                price: "7500.00",
                category: "photography",
                owner: { id: "u1", name: "Ana Cruz" },
              },
            ],
          },
        };
      }
      if (url === "/asset") return { data: { assets: [] } };
      return { data: { venues: [], data: [] } };
    });
    useEventBuilderStore.setState({ activeCategory: "talent" });
    const { result } = renderHook(() => useEventBuilder());
    await waitFor(() =>
      expect(result.current.filteredResources).toHaveLength(1),
    );
    expect(result.current.filteredResources[0]).toMatchObject({
      resourceType: "talent",
      category: "photography",
      providerId: "u1",
      providerName: "Ana Cruz",
    });

    act(() => result.current.setSearchQuery("ana"));
    expect(result.current.filteredResources).toHaveLength(1);
    act(() => result.current.setSearchQuery("nobody"));
    expect(result.current.filteredResources).toHaveLength(0);
  });
});
