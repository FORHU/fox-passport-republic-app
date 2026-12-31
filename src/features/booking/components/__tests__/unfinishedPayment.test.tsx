import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

/** app#644: a payment that isn't finished is never shown as paid. */

const h = vi.hoisted(() => ({
  params: new URLSearchParams(),
  confirmPayment: vi.fn(),
  confirmService: vi.fn(),
  confirmBooking: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => h.params,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/features/booking/api/bookings", () => ({
  confirmServiceBooking: h.confirmService,
  confirmAssetBooking: vi.fn(),
  confirmBookingPayment: h.confirmBooking,
}));
vi.mock("@/shared/components/layout/LandingHeader", () => ({
  default: () => null,
}));
vi.mock("../guests/UnsavedGuestsNotice", () => ({
  UnsavedGuestsNotice: () => null,
}));
vi.mock("@stripe/react-stripe-js", () => ({
  useStripe: () => ({ confirmPayment: h.confirmPayment }),
  useElements: () => ({ submit: () => Promise.resolve({}) }),
  PaymentElement: () => null,
}));
vi.mock("../PaymentConfirmationModal", () => ({
  default: (p: { isOpen?: boolean; onConfirm: () => void }) => (
    <button onClick={p.onConfirm}>Yes, pay</button>
  ),
}));

import ItemSuccessClient from "../ItemSuccessClient";
import StripePaymentForm from "../StripePaymentForm";
import VenueBookingSuccessClient from "../VenueBookingSuccessClient";
import { CheckoutSuccessRouter } from "../CheckoutSuccessRouter";
import { useCheckoutStore } from "@/features/booking/store/useCheckoutStore";
import { unfinishedPayment } from "../PaymentNotComplete";
import { useItemBookingStore } from "@/features/booking/store/useItemBookingStore";

beforeEach(() => {
  vi.clearAllMocks();
  h.confirmService.mockResolvedValue({});
  useItemBookingStore.setState({
    itemType: "service",
    itemName: "Photos",
    totalAmount: 100,
    charged: { amount: 100, currency: "USD" },
    bookingId: "bk-1",
  });
});

describe("unfinishedPayment", () => {
  it.each([
    [null, null],
    ["succeeded", null],
    ["processing", "processing"],
    ["failed", "failed"],
    ["anything", "failed"],
  ])("%s is %s", (status, expected) =>
    expect(unfinishedPayment(status)).toBe(expected),
  );
});

describe("gear and service success page", () => {
  it("shows what was charged, in its own currency", () => {
    h.params = new URLSearchParams(
      "payment_intent=pi_1&redirect_status=succeeded",
    );
    render(<ItemSuccessClient />);
    expect(screen.getByText("Service Booked!")).toBeInTheDocument();
    expect(screen.getByText(/(US)?\$100\.00/)).toBeInTheDocument();
    expect(h.confirmService).toHaveBeenCalled();
  });

  it.each([
    ["payment_intent=pi_1&redirect_status=failed", "Payment not completed"],
    ["payment_intent=pi_1", "Payment not completed"],
    ["", "Payment not completed"],
    [
      "payment_intent=pi_1&redirect_status=processing",
      "Payment is being processed",
    ],
  ])("doesn't say booked for '%s'", (query, heading) => {
    h.params = new URLSearchParams(query);
    render(<ItemSuccessClient />);
    expect(screen.getByRole("heading", { name: heading })).toBeInTheDocument();
    expect(screen.queryByText(/Booked!|Amount Paid/)).toBeNull();
    expect(h.confirmService).not.toHaveBeenCalled();
  });
});

describe("a payment that is given back", () => {
  const refused = (code: string) => ({
    response: { status: 409, data: { message: "You are getting it back.", code } },
  });
  const paid = "payment_intent=pi_2&redirect_status=succeeded";
  const returned = () =>
    screen.findByRole("heading", { name: "Your payment is being returned" });

  it.each(["PAID_TWICE", "PAID_AFTER_CANCELLATION"])(
    "isn't shown as a booked service (%s)",
    async (code) => {
      h.params = new URLSearchParams(paid);
      h.confirmService.mockRejectedValue(refused(code));
      render(<ItemSuccessClient />);
      expect(await returned()).toBeInTheDocument();
      expect(screen.queryByText("Service Booked!")).toBeNull();
    },
  );

  it("isn't shown as a confirmed venue", async () => {
    h.params = new URLSearchParams(`${paid}&bookingId=bk-1&total=100`);
    h.confirmBooking.mockRejectedValue(refused("PAID_AFTER_CANCELLATION"));
    render(<VenueBookingSuccessClient />);
    expect(await returned()).toBeInTheDocument();
    expect(screen.queryByText("Venue Booking Confirmed!")).toBeNull();
  });

  it("isn't shown as a confirmed event, on phones either", async () => {
    h.params = new URLSearchParams(paid);
    h.confirmBooking.mockRejectedValue(refused("PAID_AFTER_CANCELLATION"));
    useCheckoutStore.setState({ draftBookingId: "bk-1", totalAmount: 100 });
    render(<CheckoutSuccessRouter />);
    expect(await returned()).toBeInTheDocument();
    expect(screen.queryByText(/Confirmed/)).toBeNull();
  });

  it("keeps the booked page when the confirm call only failed", async () => {
    h.params = new URLSearchParams(paid);
    h.confirmService.mockRejectedValue(new Error("offline"));
    render(<ItemSuccessClient />);
    await waitFor(() => expect(h.confirmService).toHaveBeenCalled());
    expect(screen.getByText("Service Booked!")).toBeInTheDocument();
  });
});

describe("card form", () => {
  const pay = async (status: string) => {
    h.confirmPayment.mockResolvedValue({
      paymentIntent: { id: "pi_1", status },
    });
    const onSuccess = vi.fn();
    render(<StripePaymentForm totalAmount={100} onSuccess={onSuccess} />);
    fireEvent.click(screen.getByRole("button", { name: /Confirm & Pay/ }));
    fireEvent.click(await screen.findByText("Yes, pay"));
    await waitFor(() => expect(h.confirmPayment).toHaveBeenCalled());
    return onSuccess;
  };

  it("reports a payment that succeeded", async () => {
    const onSuccess = await pay("succeeded");
    await waitFor(() => expect(onSuccess).toHaveBeenCalledWith("pi_1"));
  });

  it("doesn't report one still processing, and offers no second payment", async () => {
    const onSuccess = await pay("processing");
    expect(await screen.findByRole("status")).toHaveTextContent(
      /still being processed/,
    );
    expect(onSuccess).not.toHaveBeenCalled();
    expect(screen.queryByRole("button", { name: /Confirm & Pay/ })).toBeNull();
  });
});
