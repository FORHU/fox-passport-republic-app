import { beforeEach, describe, expect, it, vi } from "vitest";

const get = vi.hoisted(() => vi.fn());
vi.mock("@/shared/lib/axios", () => ({ default: { get } }));

import {
  fetchUpcomingPayouts,
  payoutWaitText,
  type PayoutDelay,
} from "@/features/dashboard/api/payouts";

const eligibleAt = "2030-05-10T04:00:00.000Z";

describe("what a Foxer is told about a payout that waits", () => {
  beforeEach(() => get.mockReset());

  it.each([
    ["booking_not_over", /Payable from May \d+, 2030.*after the booking ends/],
    ["protection_period", /Payable from May \d+, 2030.*report a problem/],
    ["booking_not_completed", /to be completed/],
    ["booking_disputed", /reported a problem/],
    ["payment_disputed", /bank/],
    ["refund_pending", /refund/],
    ["agreement_disputed", /dispute about your agreement/],
  ] as [PayoutDelay, RegExp][])("%s", (delayReason, text) => {
    expect(payoutWaitText({ eligibleAt, delayReason })).toMatch(text);
  });

  it("names no date for one that something else holds back", () => {
    for (const delayReason of ["booking_disputed", "refund_pending"] as const) {
      expect(payoutWaitText({ eligibleAt, delayReason })).not.toMatch(/2030/);
    }
    expect(
      payoutWaitText({ eligibleAt, delayReason: null, onHold: true }),
    ).toMatch(/On hold/);
  });

  it("says nothing it doesn't know", () => {
    expect(payoutWaitText({})).toBeNull();
    expect(payoutWaitText({ delayReason: "protection_period" })).toBeNull();
  });

  it("shows no dates with an API that has none yet, but reports errors", async () => {
    get.mockRejectedValueOnce({ response: { status: 404 } });
    expect(await fetchUpcomingPayouts()).toEqual([]);
    get.mockRejectedValueOnce({ response: { status: 500 } });
    await expect(fetchUpcomingPayouts()).rejects.toBeTruthy();
  });
});
