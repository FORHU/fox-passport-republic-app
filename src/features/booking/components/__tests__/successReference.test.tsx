import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render } from "@testing-library/react";

/** The reference on a success page is the booking's own, never a made-up one. */

const h = vi.hoisted(() => ({ params: new URLSearchParams() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => h.params,
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/features/booking/api/bookings", () => ({
  confirmServiceBooking: vi.fn().mockResolvedValue({}),
  confirmAssetBooking: vi.fn().mockResolvedValue({}),
  confirmBookingPayment: vi.fn().mockResolvedValue({}),
}));
vi.mock("@/shared/components/layout/LandingHeader", () => ({
  default: () => null,
}));
vi.mock("../guests/UnsavedGuestsNotice", () => ({
  UnsavedGuestsNotice: () => null,
}));

import CheckoutSuccessClient from "../CheckoutSuccessClient";
import ItemSuccessClient from "../ItemSuccessClient";
import MobileBookingSuccess from "../MobileBookingSuccess";
import VenueBookingSuccessClient from "../VenueBookingSuccessClient";
import { useCheckoutStore } from "@/features/booking/store/useCheckoutStore";
import { useItemBookingStore } from "@/features/booking/store/useItemBookingStore";

const ID = "3f2a9c1b-7d4e-4a1b-9c2d-0e1f2a3b4c5d";

beforeEach(() => {
  h.params = new URLSearchParams({
    bookingId: ID,
    total: "100",
    payment_intent: "pi_1",
    redirect_status: "succeeded",
  });
  useCheckoutStore.setState({ draftBookingId: ID, totalAmount: 100 });
  useItemBookingStore.setState({
    itemType: "service",
    itemName: "Photos",
    totalAmount: 100,
    charged: { amount: 100, currency: "USD" },
    bookingId: ID,
  });
});

describe("the reference on a success page", () => {
  it.each([
    ["gear or service", ItemSuccessClient],
    ["venue", VenueBookingSuccessClient],
    ["event", CheckoutSuccessClient],
    ["event on a phone", MobileBookingSuccess],
  ])("%s: is the booking's own", (_name, Page) => {
    const { container } = render(<Page />);
    expect(container).toHaveTextContent("#3F2A9C1B");
    expect(container).not.toHaveTextContent(/F[PX]-/);
  });
});
