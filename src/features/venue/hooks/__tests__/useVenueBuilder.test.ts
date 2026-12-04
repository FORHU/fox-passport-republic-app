import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { useVenueBuilder } from "../useVenueBuilder";
import { useVenueBuilderStore } from "@/features/venue/store/useVenueBuilderStore";
import api from "@/shared/lib/axios";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/shared/lib/axios", () => ({
  default: { post: vi.fn(), get: vi.fn(), put: vi.fn() },
}));

const uploadFile = vi.hoisted(() => vi.fn());
vi.mock("@/shared/hooks/useFileUpload", () => ({
  useFileUpload: () => ({ uploadFile, isUploading: false }),
}));

const NEXT_YEAR = new Date().getFullYear() + 1;
const FUTURE_A = `${NEXT_YEAR}-01-15`;
const FUTURE_B = `${NEXT_YEAR}-02-03`;
const PAST = "2000-01-01";

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe("useVenueBuilder — handleSaveDraft", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useVenueBuilderStore.getState().reset();
  });

  it("posts to /venues/create with status draft", async () => {
    useVenueBuilderStore.setState({
      venueName: "The Garden",
      description: "A beautiful outdoor space",
      venueType: "outdoor",
      location: "123 Main St",
      city: "Cebu City",
      country: "Philippines",
      capacity: "80",
      baseRate: 8000,
      includedItems: [],
      addonItems: [],
      gallery: [],
    });

    vi.mocked(api.post).mockResolvedValue({
      data: { venue: { id: "venue-001" } },
    });

    const { result } = renderHook(() => useVenueBuilder(), { wrapper });

    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(vi.mocked(api.post)).toHaveBeenCalledWith(
      "/venues/create",
      expect.objectContaining({ status: "draft" }),
    );
  });

  it("sends the coverage area when one is picked (mobile#498)", async () => {
    useVenueBuilderStore.setState({
      venueName: "The Garden",
      venueType: "outdoor",
      capacity: "80",
      coverageArea: "city",
    });
    vi.mocked(api.post).mockResolvedValue({
      data: { venue: { id: "venue-001" } },
    });

    const { result } = renderHook(() => useVenueBuilder(), { wrapper });
    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(vi.mocked(api.post)).toHaveBeenCalledWith(
      "/venues/create",
      expect.objectContaining({ coverageArea: "city" }),
    );
  });

  it("leaves the coverage area out when none is picked", async () => {
    useVenueBuilderStore.setState({
      venueName: "The Garden",
      venueType: "outdoor",
      capacity: "80",
    });
    vi.mocked(api.post).mockResolvedValue({
      data: { venue: { id: "venue-001" } },
    });

    const { result } = renderHook(() => useVenueBuilder(), { wrapper });
    await act(async () => {
      await result.current.handleSaveDraft();
    });

    const body = vi.mocked(api.post).mock.calls[0][1] as Record<
      string,
      unknown
    >;
    expect(body.coverageArea).toBeUndefined();
  });

  it("does not post when venue name is missing", async () => {
    useVenueBuilderStore.setState({ venueName: "" });

    const { result } = renderHook(() => useVenueBuilder(), { wrapper });

    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(vi.mocked(api.post)).not.toHaveBeenCalled();
  });
});

describe("useVenueBuilder — closed days (blockedDates)", () => {
  const filled = {
    venueName: "The Garden",
    description: "A beautiful outdoor space",
    venueType: "outdoor",
    location: "123 Main St",
    city: "Cebu City",
    country: "Japan",
    capacity: "80",
    baseRate: 8000,
  };

  beforeEach(() => {
    vi.clearAllMocks();
    useVenueBuilderStore.getState().reset();
    vi.mocked(api.post).mockResolvedValue({
      data: { venue: { id: "venue-001" } },
    });
  });

  it("toggleClosedDay closes an open day, keeps the list sorted, and opens it again", () => {
    const { toggleClosedDay } = useVenueBuilderStore.getState();
    toggleClosedDay(FUTURE_B);
    toggleClosedDay(FUTURE_A);
    expect(useVenueBuilderStore.getState().closedDays).toEqual([
      FUTURE_A,
      FUTURE_B,
    ]);
    toggleClosedDay(FUTURE_B);
    expect(useVenueBuilderStore.getState().closedDays).toEqual([FUTURE_A]);
  });

  it("reset clears the closed days", () => {
    useVenueBuilderStore.getState().toggleClosedDay(FUTURE_A);
    useVenueBuilderStore.getState().reset();
    expect(useVenueBuilderStore.getState().closedDays).toEqual([]);
  });

  it("save draft sends the upcoming closed days and drops past ones", async () => {
    useVenueBuilderStore.setState({
      ...filled,
      closedDays: [PAST, FUTURE_A, FUTURE_B],
    });
    const { result } = renderHook(() => useVenueBuilder(), { wrapper });

    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(vi.mocked(api.post)).toHaveBeenCalledWith(
      "/venues/create",
      expect.objectContaining({ blockedDates: [FUTURE_A, FUTURE_B] }),
    );
  });

  it("saving the draft again after opening every day clears them", async () => {
    vi.mocked(api.put).mockResolvedValue({ data: { venue: { id: "venue-001" } } });
    useVenueBuilderStore.setState({ ...filled, closedDays: [FUTURE_A] });
    const { result } = renderHook(() => useVenueBuilder(), { wrapper });

    await act(async () => {
      await result.current.handleSaveDraft();
    });
    act(() => useVenueBuilderStore.getState().toggleClosedDay(FUTURE_A));
    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(vi.mocked(api.put)).toHaveBeenCalledWith(
      "/venues/venue-001",
      expect.objectContaining({ blockedDates: [] }),
    );
  });

  it("publish sends the closed days with the venue", async () => {
    uploadFile.mockResolvedValue({ fileId: "file-1" });
    useVenueBuilderStore.setState({
      ...filled,
      closedDays: [FUTURE_A],
      gallery: [
        {
          id: "g1",
          url: "https://example.test/a.jpg",
          caption: "a.jpg",
          file: new File(["x"], "a.jpg", { type: "image/jpeg" }),
        },
      ],
    });
    const { result } = renderHook(() => useVenueBuilder(), { wrapper });

    await act(async () => {
      await result.current.handlePublish();
    });

    expect(vi.mocked(api.post)).toHaveBeenCalledWith(
      "/venues/create",
      expect.objectContaining({
        status: "pending",
        blockedDates: [FUTURE_A],
      }),
    );
  });
});
