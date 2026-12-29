import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";

/** Paying by card, and a saved booking that loads late (app#644). */

const h = vi.hoisted(() => ({ createIntent: vi.fn(), push: vi.fn() }));

vi.mock("@/features/booking/api/bookings", () => ({
  createPaymentIntent: h.createIntent,
  confirmBookingPayment: vi.fn(),
  // The payment terms read the booking (app#642).
  fetchBookingById: vi.fn().mockResolvedValue({}),
  fetchServiceBooking: vi.fn().mockResolvedValue({}),
  fetchAssetBooking: vi.fn().mockResolvedValue({}),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push, back: vi.fn() }),
}));
vi.mock("@stripe/stripe-js", () => ({ loadStripe: () => Promise.resolve(null) }));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("../StripePaymentForm", () => ({
  default: ({ onSuccess }: { onSuccess?: (id: string) => void }) => (
    <button onClick={() => onSuccess?.("pi_1")}>Card accepted</button>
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

import CheckoutClient from "../CheckoutClient";
import ItemCheckoutClient from "../ItemCheckoutClient";
import { useCheckoutStore } from "@/features/booking/store/useCheckoutStore";
import { useItemBookingStore } from "@/features/booking/store/useItemBookingStore";

beforeEach(() => {
  h.createIntent.mockReset();
  h.push.mockReset();
  vi.stubGlobal(
    "IntersectionObserver",
    class {
      observe() {}
      disconnect() {}
    },
  );
  h.createIntent.mockResolvedValue({
    clientSecret: "cs_1",
    paymentIntentId: "pi_1",
    amount: 1500,
    currency: "PHP",
  });
  useItemBookingStore.setState({
    itemType: "service",
    itemName: "Photos",
    totalAmount: 1500,
    bookingId: null,
    clientSecret: null,
  });
  useCheckoutStore.setState({ draftBookingId: null, clientSecret: null });
});

describe("gear and service checkout", () => {
  it("opens the success page once the card is accepted", async () => {
    useItemBookingStore.setState({ bookingId: "bk-1" });
    render(<ItemCheckoutClient />);

    fireEvent.click(await screen.findByText("Card accepted"));

    expect(h.push).toHaveBeenCalledWith(
      "/booking/item-success?payment_intent=pi_1&redirect_status=succeeded",
    );
  });

  it("starts the payment when the saved booking loads after the page", async () => {
    render(<ItemCheckoutClient />);
    expect(h.createIntent).not.toHaveBeenCalled();

    act(() => useItemBookingStore.setState({ bookingId: "bk-1" }));

    expect(await screen.findByText("Card accepted")).toBeInTheDocument();
    expect(h.createIntent).toHaveBeenCalledTimes(1);
  });
});

describe("event checkout", () => {
  it("starts the payment when the saved booking loads after the page", async () => {
    render(<CheckoutClient />);
    expect(h.createIntent).not.toHaveBeenCalled();

    act(() => useCheckoutStore.setState({ draftBookingId: "bk-2" }));

    await waitFor(() => expect(h.createIntent).toHaveBeenCalledTimes(1));
    expect(h.createIntent.mock.calls[0][0].bookingId).toBe("bk-2");
  });
});
