import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { BookingBalance } from "@/features/booking/api/bookings";

/** A booking paid in part shows what is left, and a way to pay it. */

const h = vi.hoisted(() => ({ balance: vi.fn(), push: vi.fn() }));

vi.mock("@/features/booking/api/bookings", () => ({
  fetchBookingBalance: h.balance,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push }),
}));

import BookingBalanceCard from "../BookingBalanceCard";
import { useCheckoutStore } from "@/features/booking/store/useCheckoutStore";

const BOOKING = {
  id: "bk-1",
  eventId: "ev-1",
  guestCount: 2,
  startAt: "2099-01-01T10:00:00.000Z",
  event: { name: "Rooftop party" },
};

const halfPaid: BookingBalance = {
  totalAmount: 100,
  paidAmount: 40,
  remainingBalance: 60,
  currency: "PHP",
  payable: true,
};

function renderCard(isDirectVenueBooking = false) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BookingBalanceCard
        booking={BOOKING}
        isDirectVenueBooking={isDirectVenueBooking}
      />
    </QueryClientProvider>,
  );
}

const money = (n: number) =>
  new Intl.NumberFormat(undefined, {
    style: "currency",
    currency: "PHP",
    maximumFractionDigits: 2,
  }).format(n);

beforeEach(() => {
  vi.clearAllMocks();
});

describe("BookingBalanceCard", () => {
  it("shows what is paid and what is left on a half-paid booking", async () => {
    h.balance.mockResolvedValue(halfPaid);
    renderCard();

    expect(await screen.findByText("Left to pay")).toBeInTheDocument();
    expect(screen.getByText(money(60))).toBeInTheDocument();
    expect(screen.getByText(money(40))).toBeInTheDocument();
  });

  it("Pay the rest opens event checkout for this booking", async () => {
    h.balance.mockResolvedValue(halfPaid);
    renderCard();

    await userEvent.click(
      await screen.findByRole("button", { name: "Pay the rest" }),
    );

    expect(h.push).toHaveBeenCalledWith("/checkout");
    const state = useCheckoutStore.getState();
    expect(state.draftBookingId).toBe("bk-1");
    expect(state.clientSecret).toBeNull();
    expect(state.totalAmount).toBe(100);
  });

  it("Pay the rest opens venue checkout for a direct venue booking", async () => {
    h.balance.mockResolvedValue(halfPaid);
    renderCard(true);

    await userEvent.click(
      await screen.findByRole("button", { name: "Pay the rest" }),
    );

    expect(h.push).toHaveBeenCalledWith(
      "/booking/venue/checkout?bookingId=bk-1&total=100",
    );
  });

  it("offers no payment when the booking can't be paid now", async () => {
    h.balance.mockResolvedValue({ ...halfPaid, payable: false });
    renderCard();

    expect(await screen.findByText("Left to pay")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Pay the rest" }),
    ).not.toBeInTheDocument();
  });

  it.each([
    ["nothing is paid yet", { paidAmount: 0, remainingBalance: 100 }],
    ["it is fully paid", { paidAmount: 100, remainingBalance: 0 }],
  ])("shows nothing when %s", async (_, over) => {
    h.balance.mockResolvedValue({ ...halfPaid, ...over });
    const { container } = renderCard();

    await vi.waitFor(() => expect(h.balance).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 0));
    expect(container).toBeEmptyDOMElement();
  });
});
