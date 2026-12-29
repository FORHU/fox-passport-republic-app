import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

/** app#644: a payment that isn't finished is never shown as paid. */

const h = vi.hoisted(() => ({
  params: new URLSearchParams(),
  confirmPayment: vi.fn(),
  confirmService: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => h.params,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/features/booking/api/bookings", () => ({
  confirmServiceBooking: h.confirmService,
  confirmAssetBooking: vi.fn(),
}));
vi.mock("@/shared/components/layout/LandingHeader", () => ({
  default: () => null,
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
