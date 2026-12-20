import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook, act } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";
import { useHostEventEdit } from "../useHostEventEdit";
import { updateEvent, submitEventTemplate } from "@/features/event/api/events";
import api from "@/shared/lib/axios";
import { toast } from "sonner";

vi.mock("@/shared/lib/axios", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock("sonner", () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (selector: (state: { user: { id: string } }) => unknown) =>
    selector({ user: { id: "host-001" } }),
}));

vi.mock("@/features/event/api/events", () => ({
  fetchEventsByHostId: vi.fn().mockResolvedValue([]),
  updateEvent: vi.fn(),
  submitEventTemplate: vi.fn(),
}));

// Provide builder state that satisfies submitEvent validation
vi.mock("@/features/event/hooks/useEventBuilder", () => ({
  useEventBuilder: () => ({
    eventTitle: "Year-end Party",
    category: "Corporate",
    categoryOther: "",
    description: "Annual company gathering",
    date: new Date("2026-12-01").toISOString(),
    baseItems: [
      {
        id: "venue-001",
        icon: "location_city",
        cost: 5000,
        name: "Grand Hall",
        desc: "",
      },
    ],
    gallery: [],
    maxAttendees: 100,
    financials: { suggestedPrice: 20000 },
    setIsSubmitting: vi.fn(),
    reset: vi.fn(),
  }),
  withCategoryOtherNote: (description: string) => description,
  splitCategoryOtherNote: (description: string) => ({
    categoryOther: "",
    description,
  }),
}));

function wrapper({ children }: { children: React.ReactNode }) {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return React.createElement(QueryClientProvider, { client: qc }, children);
}

describe("useHostEventEdit — handlePublish", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    vi.mocked(updateEvent).mockResolvedValue({} as unknown);
    vi.mocked(submitEventTemplate).mockResolvedValue({} as unknown);
    vi.mocked(api.get).mockResolvedValue({ data: {} });
    vi.mocked(api.post).mockResolvedValue({ data: {} });
  });

  it("attaches the venue as required before submitting (api#477)", async () => {
    const { result } = renderHook(() => useHostEventEdit("evt-001"), {
      wrapper,
    });

    await act(async () => {
      await result.current.handlePublish();
    });

    expect(vi.mocked(api.post)).toHaveBeenCalledWith(
      "/event-templates/evt-001/venues",
      expect.objectContaining({ venueId: "venue-001", isOptional: false }),
    );
  });

  it("stops and shows the API's reason when the venue can't be attached", async () => {
    vi.mocked(api.post).mockRejectedValue({
      response: {
        status: 409,
        data: {
          message: "This event has no venue, so it can't be approved.",
          code: "VENUE_REQUIRED",
        },
      },
    });
    const { result } = renderHook(() => useHostEventEdit("evt-001"), {
      wrapper,
    });

    await act(async () => {
      await result.current.handlePublish();
    });

    expect(vi.mocked(submitEventTemplate)).not.toHaveBeenCalled();
    expect(vi.mocked(toast.error)).toHaveBeenCalledWith(
      "This event has no venue, so it can't be approved.",
      {
        description:
          "Your other changes are saved. The location hasn't changed.",
      },
    );
  });

  it("calls submitEventTemplate after saving content when publish is clicked", async () => {
    const { result } = renderHook(() => useHostEventEdit("evt-001"), {
      wrapper,
    });

    await act(async () => {
      await result.current.handlePublish();
    });

    expect(vi.mocked(submitEventTemplate)).toHaveBeenCalledWith("evt-001");
  });

  it("does not call submitEventTemplate when save draft is clicked", async () => {
    const { result } = renderHook(() => useHostEventEdit("evt-001"), {
      wrapper,
    });

    await act(async () => {
      await result.current.handleSaveDraft();
    });

    expect(vi.mocked(submitEventTemplate)).not.toHaveBeenCalled();
  });

  it("does not pass status field to updateEvent — status is managed by submitEventTemplate", async () => {
    const { result } = renderHook(() => useHostEventEdit("evt-001"), {
      wrapper,
    });

    await act(async () => {
      await result.current.handlePublish();
    });

    expect(vi.mocked(updateEvent)).not.toHaveBeenCalledWith(
      expect.anything(),
      expect.objectContaining({ status: expect.anything() }),
    );
  });
});
