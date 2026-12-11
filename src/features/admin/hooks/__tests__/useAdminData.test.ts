import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

import { fetchAdminPendingEventTemplates } from "../useAdminData";

describe("fetchAdminPendingEventTemplates", () => {
  beforeEach(() => vi.clearAllMocks());

  it("loads the pending Event Template queue across every API page", async () => {
    const firstTemplate = { id: "template-1", name: "Garden Dinner" };
    const secondTemplate = { id: "template-2", name: "Studio Reception" };
    api.get
      .mockResolvedValueOnce({
        data: {
          data: [firstTemplate],
          pagination: { page: 1, totalPages: 2 },
        },
      })
      .mockResolvedValueOnce({
        data: {
          data: [secondTemplate],
          pagination: { page: 2, totalPages: 2 },
        },
      });

    await expect(fetchAdminPendingEventTemplates()).resolves.toEqual([
      firstTemplate,
      secondTemplate,
    ]);
    expect(api.get).toHaveBeenNthCalledWith(
      1,
      "/admin/event-templates/pending",
      { params: { page: 1, limit: 200 } },
    );
    expect(api.get).toHaveBeenNthCalledWith(
      2,
      "/admin/event-templates/pending",
      { params: { page: 2, limit: 200 } },
    );
  });

  it("returns an empty queue when the API data is not an array", async () => {
    api.get.mockResolvedValueOnce({ data: { data: null } });

    await expect(fetchAdminPendingEventTemplates()).resolves.toEqual([]);
  });
});
