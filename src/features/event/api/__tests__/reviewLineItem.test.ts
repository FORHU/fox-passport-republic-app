import { describe, it, expect, vi, beforeEach } from "vitest";
import api from "@/shared/lib/axios";
import { reviewLineItem } from "../marketplaceItems";

vi.mock("@/shared/lib/axios", () => ({
  default: { patch: vi.fn() },
}));

const patch = vi.mocked(api.patch);

/** api#476: the Supplier's reason and note go with a reject or decline only. */
describe("reviewLineItem", () => {
  beforeEach(() => {
    patch.mockReset();
    patch.mockResolvedValue({ data: { updated: { id: "tx" } } });
  });

  it("sends the reason and the trimmed note on a decline", async () => {
    await reviewLineItem("tx", "venue", "decline", {
      reason: "closed",
      note: "  Renovations  ",
    });
    expect(patch).toHaveBeenCalledWith("/event-transactions/tx/review", {
      type: "venue",
      action: "decline",
      reason: "closed",
      note: "Renovations",
    });
  });

  it("leaves a blank note out on a reject", async () => {
    await reviewLineItem("tx", "service", "reject", {
      reason: "already_booked",
      note: "   ",
    });
    expect(patch).toHaveBeenCalledWith("/event-transactions/tx/review", {
      type: "service",
      action: "reject",
      reason: "already_booked",
    });
  });

  it("sends no reason on confirm or cancel", async () => {
    await reviewLineItem("tx", "asset", "cancel", { reason: "other", note: "x" });
    await reviewLineItem("tx", "asset", "confirm");
    expect(patch).toHaveBeenNthCalledWith(1, "/event-transactions/tx/review", {
      type: "asset",
      action: "cancel",
    });
    expect(patch).toHaveBeenNthCalledWith(2, "/event-transactions/tx/review", {
      type: "asset",
      action: "confirm",
    });
  });

  it("returns the updated line", async () => {
    await expect(reviewLineItem("tx", "asset", "confirm")).resolves.toEqual({
      id: "tx",
    });
  });
});
