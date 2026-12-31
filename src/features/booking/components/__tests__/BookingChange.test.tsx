import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type {
  BookingChangeQuote,
  BookingEditRequest,
} from "@/features/booking/types/booking.types";

/** Asking for a change shows the API's price first, and sends it back (app#624). */

const h = vi.hoisted(() => ({
  preview: vi.fn(),
  create: vi.fn(),
  approve: vi.fn(),
  decline: vi.fn(),
  withdraw: vi.fn(),
  confirm: vi.fn(),
}));

vi.mock("@/features/booking/api/bookings", () => ({
  previewBookingChange: h.preview,
  createBookingEditRequest: h.create,
  approveBookingEditRequest: h.approve,
  declineBookingEditRequest: h.decline,
  withdrawBookingEditRequest: h.withdraw,
  confirmBookingEditDeltaPayment: h.confirm,
}));
vi.mock("@stripe/stripe-js", () => ({ loadStripe: vi.fn() }));
vi.mock("@stripe/react-stripe-js", () => ({
  Elements: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("../StripePaymentForm", () => ({
  default: ({ onSuccess }: { onSuccess: () => void }) => (
    <button onClick={onSuccess}>Pay now</button>
  ),
}));

import RequestBookingEditModal from "../RequestBookingEditModal";
import BookingEditRequestStatusCard from "../BookingEditRequestStatusCard";

const quoteOf = (
  over: Partial<BookingChangeQuote> = {},
): BookingChangeQuote => ({
  currency: "PHP",
  currentTotal: 2100,
  added: { itemsAmount: 1200, platformFeeAmount: 60, totalAmount: 1260 },
  removed: {
    itemsAmount: 0,
    discountAmount: 0,
    platformFeeAmount: 0,
    refundPercent: 100,
    totalAmount: 0,
  },
  priceDelta: 1260,
  newTotal: 3360,
  paymentRequired: true,
  lines: [{ kind: "addition", item: "base" }],
  ...over,
});

const refusal = (code: string, message: string) => ({
  response: { status: 409, data: { code, message } },
});

const requestOf = (
  over: Partial<BookingEditRequest> = {},
): BookingEditRequest => ({
  id: "r1",
  assetBookingId: "b1",
  serviceBookingId: null,
  bookingId: null,
  requestedById: "me",
  status: "pending",
  proposedQuantity: 2,
  proposedGuestCount: null,
  proposedStartDate: null,
  proposedEndDate: null,
  currentTotalAmount: 2100,
  proposedTotalAmount: 3360,
  priceDelta: 1260,
  priceQuote: quoteOf(),
  reason: null,
  declineReason: null,
  expiresAt: "2099-01-01T00:00:00.000Z",
  appliedAt: null,
  deltaPaymentIntentId: null,
  deltaRefundId: null,
  createdAt: "2026-12-21T00:00:00.000Z",
  updatedAt: "2026-12-21T00:00:00.000Z",
  canApprove: false,
  canDecline: false,
  canWithdraw: true,
  ...over,
});

beforeEach(() => vi.resetAllMocks());

function openForm(onSubmitted = vi.fn()) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RequestBookingEditModal
        bookingType="asset"
        bookingId="b1"
        currentQuantityOrGuestCount={1}
        currentStartDate="2099-01-10T00:00:00.000Z"
        currentEndDate="2099-01-11T00:00:00.000Z"
        onClose={vi.fn()}
        onSubmitted={onSubmitted}
      />
    </QueryClientProvider>,
  );
  return onSubmitted;
}
const send = () => screen.getByRole("button", { name: "Send Request" });

describe("RequestBookingEditModal", () => {
  it("shows what the change costs before it can be sent, and sends that price back", async () => {
    h.preview.mockResolvedValue(quoteOf());
    h.create.mockResolvedValue(requestOf());
    const onSubmitted = openForm();
    expect(send()).toBeDisabled();
    expect(h.preview).not.toHaveBeenCalled();

    await userEvent.click(screen.getByRole("button", { name: "One more" }));
    expect(await screen.findByText("₱3,360.00")).toBeInTheDocument();
    expect(screen.getByText("₱1,260.00")).toBeInTheDocument();
    expect(h.preview).toHaveBeenCalledWith({
      bookingKind: "asset",
      bookingId: "b1",
      proposedQuantity: 2,
    });

    await userEvent.click(send());
    expect(h.create).toHaveBeenCalledWith(
      expect.objectContaining({ proposedQuantity: 2, quotedDelta: 1260 }),
    );
    expect(onSubmitted).toHaveBeenCalled();
  });

  it("shows the new price and sends nothing when it moved", async () => {
    h.preview
      .mockResolvedValueOnce(quoteOf())
      .mockResolvedValue(quoteOf({ priceDelta: 1575, newTotal: 3675 }));
    h.create.mockRejectedValue(refusal("PRICE_CHANGED", "The price changed."));
    const onSubmitted = openForm();
    await userEvent.click(screen.getByRole("button", { name: "One more" }));
    await screen.findByText("₱3,360.00");
    await userEvent.click(send());

    expect(
      await screen.findByText(/changed from ₱1,260.00 to ₱1,575.00/),
    ).toBeInTheDocument();
    expect(onSubmitted).not.toHaveBeenCalled();
    expect(send()).toBeEnabled();
  });

  it("says why a change can't be priced, and can't send it", async () => {
    h.preview.mockRejectedValue(
      refusal("BOOKING_NOT_PAID", "Pay for this booking first."),
    );
    openForm();
    await userEvent.click(screen.getByRole("button", { name: "One more" }));
    expect(
      await screen.findByText("Pay for this booking first."),
    ).toBeInTheDocument();
    expect(send()).toBeDisabled();
  });

  it("says when the cancellation policy gives nothing back", async () => {
    h.preview.mockResolvedValue(
      quoteOf({
        added: { itemsAmount: 0, platformFeeAmount: 0, totalAmount: 0 },
        priceDelta: 0,
        newTotal: 2100,
        lines: [{ kind: "reduction", item: "base" }],
      }),
    );
    openForm();
    await userEvent.click(screen.getByRole("button", { name: "One more" }));
    expect(
      await screen.findByText("None, by the cancellation policy"),
    ).toBeInTheDocument();
  });
});

describe("BookingEditRequestStatusCard", () => {
  const unpaid = {
    status: "approved" as const,
    deltaPaymentIntentId: "pi_1",
    deltaClientSecret: "secret",
  };

  it("lets the citizen pay for an approved change, or withdraw it", async () => {
    h.withdraw.mockResolvedValue(requestOf({ status: "withdrawn" }));
    const onChanged = vi.fn();
    render(
      <BookingEditRequestStatusCard
        request={requestOf(unpaid)}
        onChanged={onChanged}
      />,
    );
    expect(screen.getByText("Pay now")).toBeInTheDocument();
    expect(screen.getByText("To pay")).toBeInTheDocument();
    expect(screen.queryByText(/applied to the booking/)).toBeNull();
    await userEvent.click(screen.getByText("Withdraw request"));
    await waitFor(() =>
      expect(onChanged).toHaveBeenCalledWith(
        expect.objectContaining({ status: "withdrawn" }),
      ),
    );
  });

  it("says the payment was refunded when the change could no longer be made", async () => {
    h.confirm.mockRejectedValue(
      refusal("CHANGE_NOT_APPLIED", "Those dates were taken. Refunded."),
    );
    render(
      <BookingEditRequestStatusCard
        request={requestOf(unpaid)}
        onChanged={vi.fn()}
      />,
    );
    await userEvent.click(screen.getByText("Pay now"));
    expect(
      await screen.findByText("Those dates were taken. Refunded."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Pay now")).toBeNull();
  });

  it("shows the provider what was asked, and declines with their reason", async () => {
    const asked = requestOf({
      canApprove: true,
      canDecline: true,
      canWithdraw: false,
      proposedQuantity: null,
      proposedGuestCount: 80,
      reason: "More people",
    });
    h.decline.mockResolvedValue({ ...asked, status: "declined" });
    const onChanged = vi.fn();
    render(
      <BookingEditRequestStatusCard request={asked} onChanged={onChanged} />,
    );
    expect(screen.getByText("New number of guests: 80")).toBeInTheDocument();
    expect(screen.getByText("“More people”")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(h.decline).not.toHaveBeenCalled();
    await userEvent.type(screen.getByLabelText(/Why are you/), " Too many ");
    await userEvent.click(
      screen.getByRole("button", { name: "Decline change" }),
    );
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    expect(h.decline).toHaveBeenCalledExactlyOnceWith("r1", "Too many");
  });

  // Local midnight: a booking ends when its last day does.
  const midnight = (day: number) => new Date(2099, 0, day).toISOString();
  it.each([
    [null, midnight(12), "New last day: Jan 11, 2099"],
    [midnight(10), midnight(12), "New dates: Jan 10, 2099 – Jan 11, 2099"],
    [midnight(10), midnight(11), "New date: Jan 10, 2099"],
    [midnight(10), null, "New date: Jan 10, 2099"],
  ])("says which days are asked for (%s to %s)", (start, end, shown) => {
    render(
      <BookingEditRequestStatusCard
        request={requestOf({ proposedStartDate: start, proposedEndDate: end })}
        onChanged={vi.fn()}
      />,
    );
    expect(screen.getByText(shown)).toBeInTheDocument();
  });

  it("offers nothing to withdraw once the change is in effect or declined", () => {
    const { rerender } = render(
      <BookingEditRequestStatusCard
        request={requestOf({
          status: "approved",
          appliedAt: "2026-12-21T00:00:00.000Z",
        })}
        onChanged={vi.fn()}
      />,
    );
    expect(screen.queryByText("Withdraw request")).toBeNull();
    rerender(
      <BookingEditRequestStatusCard
        request={requestOf({ status: "declined" })}
        onChanged={vi.fn()}
      />,
    );
    expect(screen.queryByText("Withdraw request")).toBeNull();
  });

  it("lets the provider answer, and never asks them to pay", async () => {
    const asked = requestOf({
      canApprove: true,
      canDecline: true,
      canWithdraw: false,
    });
    h.approve.mockResolvedValue({ ...asked, ...unpaid });
    const onChanged = vi.fn();
    const { rerender } = render(
      <BookingEditRequestStatusCard request={asked} onChanged={onChanged} />,
    );
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(onChanged).toHaveBeenCalled());
    rerender(
      <BookingEditRequestStatusCard
        request={onChanged.mock.calls[0][0]}
        onChanged={onChanged}
      />,
    );
    expect(screen.queryByText("Pay now")).toBeNull();
    expect(
      screen.getByText(/changes once the price difference is paid/),
    ).toBeInTheDocument();
  });
});
