import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { useHostVenueEdit } from "../useHostVenueEdit";
import { useVenueBuilderStore } from "@/features/venue/store/useVenueBuilderStore";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { fetchVenuesByHostId, updateVenue } from "@/features/venue/api/venues";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/shared/hooks/useFileUpload", () => ({
  useFileUpload: () => ({ uploadFile: vi.fn(), isUploading: false }),
}));

vi.mock("@/features/venue/api/venues", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/features/venue/api/venues")>()),
  fetchVenueCatalog: vi.fn(() => new Promise(() => {})),
  fetchVenuesByHostId: vi.fn(),
  updateVenue: vi.fn(),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

const saved = (coverageArea: unknown) => ({
  id: "v1",
  mayorId: "m1",
  name: "Pine Hall",
  description: "A hall",
  category: "indoor",
  capacity: 50,
  status: "draft",
  coverageArea,
  images: [],
});

async function open(coverageArea: unknown) {
  vi.mocked(fetchVenuesByHostId).mockResolvedValue([saved(coverageArea)]);
  const hook = renderHook(() => useHostVenueEdit("v1"), { wrapper });
  await waitFor(() => expect(hook.result.current.isPrefilling).toBe(false));
  return hook;
}

describe("useHostVenueEdit: coverage area (mobile#498)", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useVenueBuilderStore.getState().reset();
    useAuthStore.setState({ user: { id: "m1" } as never });
    vi.mocked(updateVenue).mockResolvedValue({ id: "v1" });
  });

  it("shows the saved area", async () => {
    await open("province");
    expect(useVenueBuilderStore.getState().coverageArea).toBe("province");
  });

  it("ignores an area this app doesn't know", async () => {
    await open("galactic");
    expect(useVenueBuilderStore.getState().coverageArea).toBeNull();
  });

  it("saves a changed area", async () => {
    const { result } = await open(null);

    act(() => useVenueBuilderStore.getState().setCoverageArea("national"));
    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(vi.mocked(updateVenue)).toHaveBeenCalledWith(
      "v1",
      expect.objectContaining({ coverageArea: "national" }),
    );
  });

  it("sends null when the area is cleared, so the API clears it", async () => {
    const { result } = await open("city");

    act(() => useVenueBuilderStore.getState().setCoverageArea(null));
    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(vi.mocked(updateVenue)).toHaveBeenCalledWith(
      "v1",
      expect.objectContaining({ coverageArea: null }),
    );
  });
});
