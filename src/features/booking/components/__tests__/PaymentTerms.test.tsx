import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

/** app#642: the policy is shown, and agreed to, before paying. */

const h = vi.hoisted(() => ({ event: vi.fn(), asset: vi.fn(), confirmPayment: vi.fn() }));
vi.mock("@/features/booking/api/bookings", () => ({
  fetchBookingById: h.event,
  fetchServiceBooking: vi.fn(),
  fetchAssetBooking: h.asset,
}));
vi.mock("@stripe/react-stripe-js", () => ({
  useStripe: () => ({ confirmPayment: h.confirmPayment }),
  useElements: () => ({ submit: vi.fn() }),
  PaymentElement: () => null,
}));

import PaymentTerms from "../PaymentTerms";
import StripePaymentForm from "../StripePaymentForm";

const show = (
  onAgreedChange = vi.fn(),
  kind: "event" | "asset" = "event",
) => {
  render(
    <PaymentTerms
      bookingId="bk-1"
      kind={kind}
      agreed={false}
      onAgreedChange={onAgreedChange}
    />,
  );
  return onAgreedChange;
};

beforeEach(() => vi.clearAllMocks());

describe("PaymentTerms", () => {
  it("shows the booking's own policy, then lets it be agreed to", async () => {
    h.event.mockResolvedValue({
      cancellationPolicySnapshot: {
        name: "Moderate",
        rules: [{ hoursBeforeEvent: 48, refundPercent: 100 }],
      },
    });
    const onAgreedChange = show();
    expect(screen.getByRole("checkbox")).toBeDisabled();

    expect(
      await screen.findByText(
        "Full refund if you cancel at least 48 hours before the start.",
      ),
    ).toBeInTheDocument();
    const box = screen.getByRole("checkbox", {
      name: /I agree to the Terms of Service.*and the cancellation policy above/,
    });
    fireEvent.click(box);
    expect(onAgreedChange).toHaveBeenCalledWith(true);
  });

  it("can't be agreed to while the policy failed to load, and retries", async () => {
    h.event.mockRejectedValueOnce(new Error("offline"));
    h.event.mockResolvedValueOnce({
      cancellationPolicySnapshot: { name: null, rules: [] },
    });
    show();
    const retry = await screen.findByRole("button", { name: "Try again" });
    expect(screen.getByRole("checkbox")).toBeDisabled();

    fireEvent.click(retry);
    expect(
      await screen.findByText("Full refund if you cancel before the start."),
    ).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeEnabled();
  });

  it("waits for an event's policy instead of agreeing to one it can't show", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.event.mockResolvedValueOnce({}).mockResolvedValueOnce({
      cancellationPolicySnapshot: { name: "Strict", rules: [] },
    });
    show();
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(screen.getByRole("checkbox")).toBeDisabled();
    expect(screen.getByRole("status")).toBeInTheDocument();

    await act(() => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.getByText(/: Strict/)).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeEnabled();
    vi.useRealTimers();
  });

  it("offers a retry when an event's policy never comes", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    h.event.mockResolvedValue({});
    show();
    await act(() => vi.advanceTimersByTimeAsync(40_000));
    expect(screen.getByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeDisabled();
    vi.useRealTimers();
  });

  it("points to the listing for an old gear booking without a saved policy", async () => {
    h.asset.mockResolvedValue({});
    show(vi.fn(), "asset");
    expect(
      await screen.findByText(
        "The cancellation policy shown on the listing applies.",
      ),
    ).toBeInTheDocument();
    expect(screen.getByRole("checkbox")).toBeEnabled();
  });

  it("clears an earlier tick when the policy loads again", () => {
    h.event.mockResolvedValue({});
    expect(show()).toHaveBeenCalledWith(false);
  });
});

describe("StripePaymentForm", () => {
  it("doesn't start paying while held", () => {
    const { rerender } = render(<StripePaymentForm totalAmount={100} payDisabled />);
    const pay = () => screen.getByRole("button", { name: /Confirm & Pay/ });
    expect(pay()).toBeDisabled();

    rerender(<StripePaymentForm totalAmount={100} />);
    expect(pay()).toBeEnabled();
  });

  it("doesn't start paying through its ref while held", async () => {
    const ref = { current: null as { submit: () => Promise<void> } | null };
    render(<StripePaymentForm ref={ref} totalAmount={100} hideButton payDisabled />);
    await ref.current!.submit();
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(h.confirmPayment).not.toHaveBeenCalled();
  });
});
