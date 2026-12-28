import { beforeEach, describe, expect, it, vi } from "vitest";

const post = vi.hoisted(() => vi.fn());
vi.mock("@/shared/lib/axios", () => ({ default: { post } }));

import {
  assignDashboardRefund,
  issueBookingRefund,
  issueItemizedRefund,
} from "../bookings";

describe("admin refund API calls", () => {
  beforeEach(() => post.mockReset().mockResolvedValue({ data: { data: {} } }));

  it("sends a booking refund with its stable idempotency key", async () => {
    const payload = {
      amount: 350,
      reason: "Venue unavailable",
      for: "booking" as const,
    };
    await issueBookingRefund("booking/42", payload, "same-key-on-retry");

    expect(post).toHaveBeenCalledWith(
      "/admin/bookings/booking%2F42/refund",
      payload,
      { headers: { "Idempotency-Key": "same-key-on-retry" } },
    );
  });

  it("sends an itemized refund with its stable idempotency key", async () => {
    const payload = { kind: "asset" as const, amount: 250, reason: "Damage" };
    await issueItemizedRefund("line-1", payload, "same-item-key");

    expect(post).toHaveBeenCalledWith(
      "/admin/transactions/line-1/refund",
      payload,
      { headers: { "Idempotency-Key": "same-item-key" } },
    );
  });

  it("assigns a dashboard refund without requesting a second Stripe refund", async () => {
    await assignDashboardRefund("refund-1", { for: "line", lineId: "line-5" });

    expect(post).toHaveBeenCalledWith("/admin/refunds/refund-1/assign", {
      for: "line",
      lineId: "line-5",
    });
  });
});
