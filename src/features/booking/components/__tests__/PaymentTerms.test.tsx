import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { act, fireEvent, render, screen } from "@testing-library/react";

/** app#642: the policy is shown, and agreed to, before paying. */

const h = vi.hoisted(() => ({
  event: vi.fn(),
  asset: vi.fn(),
  confirmPayment: vi.fn(),
  get: vi.fn(),
  post: vi.fn(),
}));
vi.mock("@/shared/lib/axios", () => ({ default: { get: h.get, post: h.post } }));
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

import { AxiosError, type AxiosResponse } from "axios";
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

const refused = (status: number, code?: string) =>
  new AxiosError("no", undefined, undefined, undefined, {
    status,
    data: { code },
  } as AxiosResponse);

// An API without the consent records, unless a test says otherwise.
beforeEach(() => {
  vi.clearAllMocks();
  h.get.mockReset().mockRejectedValue(refused(404));
  h.post.mockReset();
});

describe("saving the agreement (api#982)", () => {
  const sha256 = "a".repeat(64);
  const policy = (name: string, hash = sha256) => ({
    data: {
      data: { version: hash, sha256: hash, snapshot: { name, rules: [] } },
    },
  });

  it("counts as agreed only once the API has saved it", async () => {
    h.get.mockResolvedValue(policy("Moderate"));
    let saved = () => {};
    h.post.mockReturnValue(new Promise<void>((done) => (saved = done)));
    const onAgreedChange = show();
    expect(await screen.findByText(/: Moderate/)).toBeInTheDocument();
    expect(h.event).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("checkbox"));
    expect(screen.getByRole("status")).toHaveTextContent("Saving");
    expect(onAgreedChange).not.toHaveBeenCalledWith(true);
    expect(h.post).toHaveBeenCalledWith("/consent/acceptances", {
      context: "checkout",
      acceptances: [
        {
          type: "cancellation_policy",
          version: sha256,
          sha256,
          accepted: true,
          idempotencyKey: `policy:event:bk-1:${"a".repeat(16)}`,
          booking: { kind: "event", id: "bk-1" },
        },
      ],
    });
    await act(async () => saved());
    expect(onAgreedChange).toHaveBeenLastCalledWith(true);
  });

  it("stays not agreed when saving fails, and can be tried again", async () => {
    h.get.mockResolvedValue(policy("Moderate"));
    h.post.mockRejectedValueOnce(refused(503)).mockResolvedValueOnce({});
    const onAgreedChange = show();
    await screen.findByText(/: Moderate/);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "We couldn't save your agreement",
    );
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(onAgreedChange).not.toHaveBeenCalledWith(true);

    await act(async () => fireEvent.click(screen.getByRole("checkbox")));
    expect(onAgreedChange).toHaveBeenLastCalledWith(true);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("shows the new policy when it changed meanwhile", async () => {
    h.get
      .mockResolvedValueOnce(policy("Old"))
      .mockResolvedValueOnce(policy("New", "b".repeat(64)));
    h.post.mockRejectedValue(refused(409, "CONSENT_OUTDATED"));
    const onAgreedChange = show();
    await screen.findByText(/: Old/);
    fireEvent.click(screen.getByRole("checkbox"));
    expect(await screen.findByText(/: New/)).toBeInTheDocument();
    expect(screen.getByRole("alert")).toHaveTextContent("The policy changed");
    expect(screen.getByRole("checkbox")).not.toBeChecked();
    expect(onAgreedChange).not.toHaveBeenCalledWith(true);
  });

  it("ignores an answer that comes after the box was cleared", async () => {
    h.get.mockResolvedValue(policy("Moderate"));
    let saved = () => {};
    h.post.mockReturnValue(new Promise<void>((done) => (saved = done)));
    const onAgreedChange = show();
    await screen.findByText(/: Moderate/);
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("checkbox"));
    await act(async () => saved());
    expect(onAgreedChange).not.toHaveBeenCalledWith(true);
  });

  it("doesn't fall back to the booking when the API fails", async () => {
    h.get.mockRejectedValue(refused(500));
    show();
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(h.event).not.toHaveBeenCalled();
    expect(screen.getByRole("checkbox")).toBeDisabled();
  });
});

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
