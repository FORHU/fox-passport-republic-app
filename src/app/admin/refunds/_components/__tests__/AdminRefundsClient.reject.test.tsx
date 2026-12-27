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
      target: { value: "  Paid back by bank transfer on 12-20.  " },
    });
    expect(confirm).not.toBeDisabled();
    fireEvent.click(confirm);

    await waitFor(() =>
      expect(api.resolveDispute).toHaveBeenCalledWith(
        "r1",
        "reject",
        "  Paid back by bank transfer on 12-20.  ",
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
