import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

import {
  getMyFoxerScore,
  getPublicFoxerReputation,
} from "@/shared/api/foxerScore";

describe("Foxer Score API paths", () => {
  beforeEach(() => vi.clearAllMocks());

  it("uses the shared proxy base path for the signed-in score", async () => {
    const score = { foxerScore: 92 };
    api.get.mockResolvedValue({ data: { success: true, data: score } });

    await expect(getMyFoxerScore()).resolves.toEqual(score);

    expect(api.get).toHaveBeenCalledWith("/foxer-score/me");
  });

  it("uses the shared proxy base path for public reputation", async () => {
    const reputation = { averageRating: 4.8 };
    api.get.mockResolvedValue({ data: { success: true, data: reputation } });

    await expect(getPublicFoxerReputation("foxer-123")).resolves.toEqual(
      reputation,
    );

    expect(api.get).toHaveBeenCalledWith("/foxer-score/foxer-123");
  });
});
