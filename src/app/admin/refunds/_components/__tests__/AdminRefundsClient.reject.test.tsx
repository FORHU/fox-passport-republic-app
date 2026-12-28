import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, fireEvent, waitFor } from "@testing-library/react";
import AdminRefundsClient from "../AdminRefundsClient";

/** app#630: rejecting a dispute asks why and sends it as `reason`. */

const api = vi.hoisted(() => ({
  fetchDisputedBookings: vi.fn(),
  resolveDispute: vi.fn(),
  issueItemizedRefund: vi.fn(),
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
  api.resolveDispute.mockReset().mockResolvedValue({});
});

describe("refunds only go through Stripe (api#939)", () => {
  it("says what approve and reject do, and offers nothing by hand", async () => {
    const { container, findByText, getByText } = render(<AdminRefundsClient />);
    await findByText("Reject");

    expect(
      getByText(/Approve sends the refund again\s+through Stripe/),
    ).toHaveTextContent("reject closes it without sending money");
    expect(container.textContent).not.toMatch(
      /by hand|manual|out-of-band|settle/i,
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
    await findByText("Reject");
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
    expect(api.issueItemizedRefund).toHaveBeenCalledWith("line-1", {
      kind: "asset",
      amount: 250,
      reason: "Gear broke",
    });
  });
});

describe("rejecting a dispute (app#630)", () => {
  it("waits for a valid reason, then sends it", async () => {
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
