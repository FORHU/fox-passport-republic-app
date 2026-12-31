import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";

/** The refund is a share of what is still booked, not of all that was paid. */

const check = vi.hoisted(() => vi.fn());
vi.mock("@/features/booking/api/bookings", () => ({
  checkCancelEligibility: check,
  cancelBooking: vi.fn(),
}));

import CancelBookingModal from "../CancelBookingModal";

const quote = {
  eligible: true,
  refundPercent: 50,
  totalPaid: 11025,
  estimatedRefund: 3150,
  message: "50% refund",
  hoursUntilStart: 100,
};
const open = async () => {
  render(
    <CancelBookingModal bookingId="b1" onClose={vi.fn()} onSuccess={vi.fn()} />,
  );
  await screen.findByText("Estimated Refund");
};
beforeEach(() => vi.resetAllMocks());

describe("CancelBookingModal", () => {
  it("says what is still booked after something was taken off", async () => {
    check.mockResolvedValue({ ...quote, stillBooked: 6300 });
    await open();
    expect(screen.getByText(/Still booked/)).toBeInTheDocument();
    expect(screen.getByText(/6,300/)).toBeInTheDocument();
  });

  it.each([11025, undefined])(
    "leaves it out when it says nothing new (%s)",
    async (stillBooked) => {
      check.mockResolvedValue({ ...quote, stillBooked });
      await open();
      expect(screen.queryByText(/Still booked/)).toBeNull();
    },
  );
});
