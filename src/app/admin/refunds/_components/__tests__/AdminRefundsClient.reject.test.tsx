import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/react";
import AdminRefundsClient from "../AdminRefundsClient";

/** app#630: rejecting a dispute asks why and sends it as `reason`. */

const api = vi.hoisted(() => ({
  fetchDisputedBookings: vi.fn(),
  resolveDispute: vi.fn(),
  issueItemizedRefund: vi.fn(),
  issueBookingRefund: vi.fn(),
  fetchUnassignedDashboardRefunds: vi.fn(),
  assignDashboardRefund: vi.fn(),
}));

vi.mock("@/features/booking/api/bookings", () => api);
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: () => ({ user: { id: "admin" }, isLoading: false }),
}));
vi.mock("@/shared/lib/permissions", () => ({ canAccessAdmin: () => true }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const dispute = {
  id: "r1",
  status: "pending",
  reason: "Refund attempt failed: network",
  citizen: { name: "Mara" },
  booking: { asset: { name: "PA system" } },
};

beforeEach(() => {
  api.fetchDisputedBookings.mockReset().mockResolvedValue([dispute]);
  api.fetchUnassignedDashboardRefunds.mockReset().mockResolvedValue([]);
  api.assignDashboardRefund.mockReset().mockResolvedValue({});
  api.issueItemizedRefund.mockReset();
  api.issueBookingRefund.mockReset();
  api.resolveDispute.mockReset().mockResolvedValue({});
});

describe("refunds only go through Stripe (api#939)", () => {
  it("does not offer approve or reject while a refund is pending", async () => {
    const { container, findByText, queryByText } = render(
      <AdminRefundsClient />,
    );
    await findByText("pending");

    expect(queryByText("Approve")).toBeNull();
    expect(queryByText("Reject")).toBeNull();
    expect(container.textContent).not.toMatch(
      /by hand|manual|out-of-band|settle/i,
    );
  });

  it("offers retry and reject only for a failed refund", async () => {
    api.fetchDisputedBookings.mockResolvedValueOnce([
      { ...dispute, status: "refund_failed" },
    ]);
    const { findByText } = render(<AdminRefundsClient />);
    await findByText("Approve");
    expect(await findByText("Reject")).toBeTruthy();
  });

  it("reviews and sends a booking refund through the API with its destination", async () => {
    api.issueBookingRefund.mockResolvedValueOnce({ sent: 350, failed: 0 });
    const { findByText, getByLabelText, getByText } = render(
      <AdminRefundsClient />,
    );
    await findByText("Event or venue booking refund");
    fireEvent.change(getByLabelText("Booking ID"), {
      target: { value: "booking-42" },
    });
    fireEvent.change(
      getByLabelText("Amount (₱)", { selector: "#booking-refund-amount" }),
      {
        target: { value: "350" },
      },
    );
    fireEvent.change(
      getByLabelText("Reason", { selector: "#booking-refund-reason" }),
      {
        target: { value: "Venue unavailable" },
      },
    );
    fireEvent.click(getByText("Review booking refund"));
    fireEvent.click(getByText("Confirm and send refund"));

    await waitFor(() =>
      expect(api.issueBookingRefund).toHaveBeenCalledWith(
        "booking-42",
        {
          amount: 350,
          reason: "Venue unavailable",
          for: "booking",
        },
        expect.any(String),
      ),
    );
    expect(await findByText(/Stripe accepted ₱350.00/)).toBeTruthy();
  });

  it("reuses a booking refund idempotency key after an ambiguous failure", async () => {
    api.issueBookingRefund
      .mockRejectedValueOnce(new Error("request timed out"))
      .mockResolvedValueOnce({ sent: 350, failed: 0 });
    const { findByText, getByLabelText, getByText } = render(
      <AdminRefundsClient />,
    );
    await findByText("Event or venue booking refund");
    fireEvent.change(getByLabelText("Booking ID"), {
      target: { value: "booking-42" },
    });
    fireEvent.change(
      getByLabelText("Amount (₱)", { selector: "#booking-refund-amount" }),
      {
        target: { value: "350" },
      },
    );
    fireEvent.change(
      getByLabelText("Reason", { selector: "#booking-refund-reason" }),
      {
        target: { value: "Venue unavailable" },
      },
    );
    fireEvent.click(getByText("Review booking refund"));
    fireEvent.click(getByText("Confirm and send refund"));
    await waitFor(() =>
      expect(api.issueBookingRefund).toHaveBeenCalledTimes(1),
    );
    fireEvent.click(getByText("Confirm and send refund"));

    await waitFor(() =>
      expect(api.issueBookingRefund).toHaveBeenCalledTimes(2),
    );
    expect(api.issueBookingRefund.mock.calls[1][2]).toBe(
      api.issueBookingRefund.mock.calls[0][2],
    );
  });

  it("reuses an itemized refund idempotency key after an ambiguous failure", async () => {
    api.issueItemizedRefund
      .mockRejectedValueOnce(new Error("request timed out"))
      .mockResolvedValueOnce({ id: "re1", status: "succeeded" });
    const { findByText, getByText, getByPlaceholderText } = render(
      <AdminRefundsClient />,
    );
    await findByText("Booking disputes");
    fireEvent.change(getByPlaceholderText(/transaction id/), {
      target: { value: "line-1" },
    });
    fireEvent.change(getByPlaceholderText("0.00"), {
      target: { value: "250" },
    });
    fireEvent.change(getByPlaceholderText(/Recorded permanently/), {
      target: { value: "Gear broke" },
    });
    fireEvent.click(getByText("Issue refund"));
    await waitFor(() =>
      expect(api.issueItemizedRefund).toHaveBeenCalledTimes(1),
    );
    fireEvent.click(getByText("Issue refund"));

    await waitFor(() =>
      expect(api.issueItemizedRefund).toHaveBeenCalledTimes(2),
    );
    expect(api.issueItemizedRefund.mock.calls[1][2]).toBe(
      api.issueItemizedRefund.mock.calls[0][2],
    );
  });

  it("assigns a dashboard refund to one booking item without sending money again", async () => {
    api.fetchUnassignedDashboardRefunds.mockResolvedValueOnce([
      {
        refundId: "refund-8",
        amount: 420,
        currency: "PHP",
        refundedAt: "2026-12-28T10:00:00.000Z",
        stripeRefundId: "re_stripe8",
        bookingIds: ["booking-42"],
        sponsorshipId: null,
        items: [{ id: "line-5", name: "PA system", paid: 500 }],
      },
    ]);
    const { findByText, getByRole, getByText } = render(<AdminRefundsClient />);
    await findByText("Dashboard refunds to assign");
    expect(
      getByText(/These refunds already went through in Stripe/),
    ).toBeTruthy();

    fireEvent.click(
      getByRole("button", { name: /Who bears the payout deduction/ }),
    );
    fireEvent.click(getByRole("option", { name: "One booking item" }));
    fireEvent.click(getByText("Choose an item"));
    fireEvent.click(getByRole("option", { name: /PA system/ }));
    fireEvent.click(getByText("Review assignment"));
    fireEvent.click(getByText("Confirm assignment"));

    await waitFor(() =>
      expect(api.assignDashboardRefund).toHaveBeenCalledWith("refund-8", {
        for: "line",
        lineId: "line-5",
      }),
    );
  });

  it("still sends an itemized refund, and says the payout is taken back", async () => {
    api.issueItemizedRefund.mockResolvedValue({
      id: "re1",
      status: "succeeded",
      alreadyPaidOutWarning: true,
    });
    const { findByText, getByText, getByPlaceholderText } = render(
      <AdminRefundsClient />,
    );
    await findByText("Booking disputes");
    fireEvent.change(getByPlaceholderText(/transaction id/), {
      target: { value: "line-1" },
    });
    fireEvent.change(getByPlaceholderText("0.00"), {
      target: { value: "250" },
    });
    fireEvent.change(getByPlaceholderText(/Recorded permanently/), {
      target: { value: "Gear broke" },
    });
    fireEvent.click(getByText("Issue refund"));

    await findByText(/is taken back from that payout/);
    expect(api.issueItemizedRefund).toHaveBeenCalledWith(
      "line-1",
      {
        kind: "asset",
        amount: 250,
        reason: "Gear broke",
      },
      expect.any(String),
    );
  });
});

describe("rejecting a dispute (app#630)", () => {
  it("waits for a valid reason, then sends it", async () => {
    api.fetchDisputedBookings.mockResolvedValueOnce([
      { ...dispute, status: "refund_failed" },
    ]);
    const { findByText, getByText, getByLabelText } = render(
      <AdminRefundsClient />,
    );
    fireEvent.click(await findByText("Reject"));
    expect(api.resolveDispute).not.toHaveBeenCalled();

    const confirm = getByText("Confirm reject").closest("button")!;
    expect(confirm).toBeDisabled();
    expect(getByText("10 more characters required")).toBeTruthy();

    fireEvent.change(getByLabelText(/Why is it rejected/), {
      target: { value: "  Not owed: the booking went ahead.  " },
    });
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(api.resolveDispute).toHaveBeenCalledWith(
        "r1",
        "reject",
        "  Not owed: the booking went ahead.  ",
      ),
    );
  });

  it("approves without asking for a reason", async () => {
    api.fetchDisputedBookings.mockResolvedValueOnce([
      { ...dispute, status: "refund_failed" },
    ]);
    const { findByText } = render(<AdminRefundsClient />);
    fireEvent.click(await findByText("Approve"));
    await waitFor(() =>
      expect(api.resolveDispute).toHaveBeenCalledWith(
        "r1",
        "approve",
        undefined,
      ),
    );
  });
});
