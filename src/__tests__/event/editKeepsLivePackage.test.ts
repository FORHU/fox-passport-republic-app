import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import React from "react";

/**
 * app#610: opening a live package in the editor saved it by itself, which took
 * it off the public site and turned its category into "Other".
 */

const api = vi.hoisted(() => ({
  get: vi.fn(),
  post: vi.fn(),
  put: vi.fn(),
  delete: vi.fn(),
}));
const found = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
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
vi.mock("@/shared/auth/useAuthStore", () => {
  const state = { user: { id: "host" } };
  return {
    useAuthStore: Object.assign(
      (pick: (s: typeof state) => unknown) => pick(state),
      { subscribe: vi.fn(), getState: () => state },
    ),
  };
});
vi.mock("@/shared/api/venue-affiliations", () => ({
  fetchMyAffiliations: vi.fn(async () => ({
    asEventFoxer: [],
    asVenueMayor: [],
  })),
}));
vi.mock("@/features/event/api/events", () => ({
  fetchEventsByHostId: vi.fn(async () => [found.current]),
  fetchOrganizerEvents: vi.fn(async () => []),
  updateEvent: (id: string, payload: unknown) =>
    api.put(`/event-templates/${id}`, payload),
  submitEventTemplate: vi.fn(),
}));

import { useHostEventEdit } from "@/features/event/hooks/useHostEventEdit";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";

const wrapper = ({ children }: { children: React.ReactNode }) =>
  React.createElement(
    QueryClientProvider,
    { client: new QueryClient() },
    children,
  );
const settle = (ms = 5000) =>
  act(async () => {
    await vi.advanceTimersByTimeAsync(ms);
  });
const saves = () => api.put.mock.calls.map(([, payload]) => payload);

describe("editing a live package", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    vi.clearAllMocks();
    useEventBuilderStore.getState().reset();
    api.get.mockResolvedValue({ data: { venues: [], data: [] } });
    api.put.mockResolvedValue({ data: {} });
    found.current = {
      id: "t1",
      ownerId: "host",
      name: "Garden wedding",
      description: "Dinner under the trees.",
      category: "wedding",
      cancellationPolicyId: "cp1",
      status: "published",
      isPublic: true,
    };
  });
  afterEach(() => vi.useRealTimers());

  it("saves nothing when it's only opened", async () => {
    const { result } = renderHook(() => useHostEventEdit("t1"), { wrapper });
    await settle();
    expect(result.current.eventTitle).toBe("Garden wedding");
    expect(result.current.category).toBe("Wedding");
    expect(result.current.cancellationPolicyId).toBe("cp1");
    expect(saves()).toEqual([]);
  });

  it("saves nothing that an earlier session left in the builder", async () => {
    useEventBuilderStore.getState().setDraftId("old");
    useEventBuilderStore.getState().setEventTitle("Old one");
    renderHook(() => useHostEventEdit("t1"), { wrapper });
    await settle();
    expect(saves()).toEqual([]);
  });

  it("saves a real change by itself, and putting it back", async () => {
    const { result } = renderHook(() => useHostEventEdit("t1"), { wrapper });
    await settle();
    act(() => result.current.setEventTitle("Garden party"));
    await settle();
    act(() => result.current.setEventTitle("Garden wedding"));
    await settle();
    expect(saves()).toEqual([
      expect.objectContaining({ name: "Garden party", category: "wedding" }),
      expect.objectContaining({ name: "Garden wedding", category: "wedding" }),
    ]);
  });

  it.each(["corporate", "birthday", "wedding", "social", "other"])(
    "keeps the category %s when saving",
    async (category) => {
      found.current = { ...found.current, category };
      const { result } = renderHook(() => useHostEventEdit("t1"), { wrapper });
      await settle();
      await act(async () => {
        await result.current.handleSaveDraft();
      });
      expect(saves()).toEqual([expect.objectContaining({ category })]);
    },
  );
});
