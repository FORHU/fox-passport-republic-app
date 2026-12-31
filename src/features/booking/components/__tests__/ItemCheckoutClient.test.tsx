import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";

/** After api#559 the server decides what a booking payment charges. */

const h = vi.hoisted(() => ({
  createIntent: vi.fn(),
  fetchAssetBooking: vi.fn(),
  acceptPolicy: vi.fn(),
}));

vi.mock("@/features/booking/api/bookings", () => ({
  createPaymentIntent: h.createIntent,
  fetchAssetBooking: h.fetchAssetBooking,
  fetchServiceBooking: vi.fn(),
  fetchBookingById: vi.fn(),
}));
vi.mock("@/features/booking/api/consent", () => ({
  fetchPolicyToAccept: () =>
    Promise.resolve({
      version: "v",
      sha256: "s",
      snapshot: { name: null, rules: [] },
    }),
  acceptPolicy: h.acceptPolicy,
  isPolicyOutdated: () => false,
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));
vi.mock("@stripe/stripe-js", () => ({ loadStripe: () => Promise.resolve(null) }));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../StripePaymentForm", () => ({
  default: ({
    totalAmount,
    currency,
    beforePay,
    payDisabled,
  }: {
    totalAmount: number;
    currency?: string;
    beforePay?: React.ReactNode;
    payDisabled?: boolean;
  }) => (
    <>
      <p>
        Pay form {totalAmount} {currency}
      </p>
      {beforePay}
      <button disabled={payDisabled}>Pay</button>
    </>
  ),
}));
vi.mock("@/shared/components/layout/LandingHeader", () => ({
  default: () => null,
}));
vi.mock("@/shared/components/ui/BackButton", () => ({
  BackButton: () => null,
}));
vi.mock("@/shared/auth/useAuthStore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/auth/useAuthStore")>()),
  useAuthStore: () => ({ user: null }),
}));
vi.mock("@/shared/providers/CurrencyProvider", () => ({
  useCurrency: () => ({ currency: "PHP", format: (n: number) => String(n) }),
}));

import ItemCheckoutClient from "../ItemCheckoutClient";
import { useItemBookingStore } from "@/features/booking/store/useItemBookingStore";

beforeEach(() => {
  vi.clearAllMocks();
  h.fetchAssetBooking.mockResolvedValue({
    cancellationPolicySnapshot: { name: null, rules: [] },
  });
  useItemBookingStore.setState({
    itemType: "asset",
    itemName: "Speaker",
    itemImage: null,
    providerName: "Gear Co",
    totalAmount: 999,
    scheduledDate: null,
    location: null,
    bookingId: "bk-1",
    clientSecret: null,
  });
});

describe("item checkout", () => {
  it("sends only the booking and shows what the server charges", async () => {
    h.createIntent.mockResolvedValue({
      clientSecret: "cs_1",
      paymentIntentId: "pi_1",
      amount: 1500,
      currency: "PHP",
    });

    render(<ItemCheckoutClient />);

    expect(await screen.findByText("Pay form 1500 PHP")).toBeInTheDocument();
    expect(h.createIntent).toHaveBeenCalledWith({
      bookingId: "bk-1",
      description: "Equipment Rental: Speaker",
    });
    expect(h.createIntent.mock.calls[0][0]).not.toHaveProperty("amount");
    expect(h.createIntent.mock.calls[0][0]).not.toHaveProperty("currency");
  });

  it("holds payment until the terms are agreed to (app#642)", async () => {
    h.createIntent.mockResolvedValue({
      clientSecret: "cs_1",
      paymentIntentId: "pi_1",
      amount: 1500,
      currency: "PHP",
    });

    render(<ItemCheckoutClient />);

    const pay = await screen.findByRole("button", { name: "Pay" });
    expect(pay).toBeDisabled();

    const box = screen.getByRole("checkbox");
    await waitFor(() => expect(box).toBeEnabled());
    fireEvent.click(box);
    // Only once the API has saved the agreement (api#982).
    await waitFor(() => expect(pay).toBeEnabled());
    expect(h.acceptPolicy).toHaveBeenCalledWith(
      "asset",
      "bk-1",
      expect.objectContaining({ sha256: "s" }),
    );
  });

  it("shows the server's refusal as it comes, with no retry when it can't help", async () => {
    h.createIntent.mockRejectedValue({
      response: {
        status: 409,
        data: {
          success: false,
          code: "NOT_PAYABLE",
          message: "This booking is already paid.",
        },
      },
    });

    render(<ItemCheckoutClient />);

    expect(
      await screen.findByText("This booking is already paid."),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Try again" }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole("link", { name: "View booking" })).toHaveAttribute(
      "href",
      "/booking",
    );
  });

  it("offers a retry for a refusal that may change", async () => {
    h.createIntent.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          code: "AWAITING_SUPPLIERS",
          message: "Some Suppliers haven't confirmed yet. You can pay once they do.",
        },
      },
    });

    render(<ItemCheckoutClient />);

    expect(
      await screen.findByRole("button", { name: "Try again" }),
    ).toBeInTheDocument();
  });

  it("asks nothing without a booking", async () => {
    useItemBookingStore.setState({ bookingId: null });

    render(<ItemCheckoutClient />);

    expect(await screen.findByText("No booking found.")).toBeInTheDocument();
    await waitFor(() => expect(h.createIntent).not.toHaveBeenCalled());
  });
});
