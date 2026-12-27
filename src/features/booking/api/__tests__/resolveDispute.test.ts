import { describe, it, expect, vi, beforeEach } from "vitest";

const patch = vi.hoisted(() => vi.fn());
vi.mock("@/shared/lib/axios", () => ({ default: { patch } }));

import { resolveDispute } from "../bookings";

/** app#630: the API reads a reject's reason from `reason` (D6, api#795). */
describe("resolveDispute", () => {
  beforeEach(() => patch.mockReset().mockResolvedValue({ data: { data: {} } }));

  it("sends a reject's reason, trimmed, as reason", async () => {
    await resolveDispute("r1", "reject", "  Paid back by bank transfer.  ");
    expect(patch).toHaveBeenCalledWith("/admin/disputes/r1/resolve", {
      action: "reject",
      reason: "Paid back by bank transfer.",
    });
  });

  it("sends no reason on approve", async () => {
    await resolveDispute("r1", "approve");
    expect(patch).toHaveBeenCalledWith("/admin/disputes/r1/resolve", {
      action: "approve",
    });
  });
});
