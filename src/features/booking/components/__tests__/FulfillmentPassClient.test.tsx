import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: vi.fn(), push: vi.fn() }),
}));
const api = vi.hoisted(() => ({
  fetchAssetBooking: vi.fn(),
  cancelItemBooking: vi.fn(),
}));
vi.mock("@/features/booking/api/bookings", async (original) => ({
  ...(await original<object>()),
  ...api,
  getBookingEditRequest: vi.fn().mockResolvedValue(null),
}));

import FulfillmentPassClient from "../FulfillmentPassClient";

const booking = (over: object = {}) => ({
  id: "b1",
  status: "confirmed",
  totalAmount: 1050,
  quantity: 1,
  startDate: "2099-01-20T00:00:00.000Z",
  endDate: "2099-01-20T23:59:59.000Z",
  asset: { name: "Light", owner: { id: "o1", name: "Gina Owner" } },
  payments: [{ id: "p1", amount: 1050, status: "paid", method: "stripe" }],
  refunds: [],
  ...over,
});
const refund = (status: string) => ({
  id: "r1",
  amount: "1050",
  currency: "PHP",
  status,
});
const show = async (over: object) => {
  api.fetchAssetBooking.mockResolvedValue(booking(over));
  render(<FulfillmentPassClient bookingType="asset" bookingId="b1" />);
  await screen.findAllByText("Light");
};

beforeEach(() => vi.clearAllMocks());

describe("a gear booking's payment status", () => {
  it.each([
    ["succeeded", /₱1,050\.00 was refunded/],
    ["processing", /A refund of ₱1,050\.00 is on its way/],
    ["failed", /hasn't gone through yet/],
  ])(
    "says what became of a cancelled booking's refund (%s)",
    async (s, text) => {
      await show({ status: "cancelled", refunds: [refund(s)] });
      expect(screen.getByText(text)).toBeInTheDocument();
      expect(screen.queryByText("PAYMENT RECEIVED")).toBeNull();
      expect(screen.queryByText(/Awaiting payment/)).toBeNull();
    },
  );

  it("says when a cancelled booking gave nothing back, or was never paid", async () => {
    await show({ status: "cancelled" });
    expect(screen.getByText(/No refund applied/)).toBeInTheDocument();
  });

  it("doesn't tick the payment of an unpaid booking", async () => {
    await show({ status: "pending", payments: [] });
    expect(screen.getByText(/hasn't been paid yet/)).toBeInTheDocument();
    expect(screen.queryByText("check")).toBeNull();
  });

  it("shows the refund as soon as the booking is cancelled", async () => {
    await show({});
    api.cancelItemBooking.mockResolvedValue({
      booking: booking({ status: "cancelled", payments: undefined }),
    });
    api.fetchAssetBooking.mockResolvedValue(
      booking({ status: "cancelled", refunds: [refund("succeeded")] }),
    );
    await userEvent.click(
      screen.getByRole("button", { name: /Cancel Booking/ }),
    );
    await userEvent.click(screen.getByRole("button", { name: "Yes, Cancel" }));
    expect(await screen.findByText(/was refunded/)).toBeInTheDocument();
  });
});
