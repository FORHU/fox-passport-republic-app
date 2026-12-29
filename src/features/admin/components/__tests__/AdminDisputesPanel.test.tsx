import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
}));
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("@/shared/lib/realtime", () => ({ pollWhileVisible: false }));
vi.mock("react-hot-toast", () => ({
  default: { success: vi.fn(), error: vi.fn() },
}));

import toast from "react-hot-toast";
import { AdminDisputesPanel } from "../AdminDisputesPanel";

function renderPanel() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AdminDisputesPanel />
    </QueryClientProvider>,
  );
}

describe("AdminDisputesPanel", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    api.get.mockResolvedValue({
      data: {
        data: [
          {
            id: "refund-1",
            bookingId: "booking-1",
            amount: 500,
            status: "failed",
            createdAt: "2026-12-16T00:00:00.000Z",
            resolved: false,
          },
        ],
        pagination: { page: 1, limit: 50, total: 1, totalPages: 1 },
      },
    });
    api.patch.mockResolvedValue({ data: { success: true } });
  });

  it("keeps reject disabled until a trimmed 10-character reason is entered and sends it", async () => {
    renderPanel();

    const reject = await screen.findByRole("button", { name: "Reject" });
    const reason = screen.getByRole("textbox", {
      name: "Reason for rejecting refund",
    });
    expect(reject).toBeDisabled();

    fireEvent.change(reason, { target: { value: " 123456789 " } });
    expect(reject).toBeDisabled();

    fireEvent.change(reason, { target: { value: " 1234567890 " } });
    expect(reject).toBeEnabled();
    fireEvent.click(reject);

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        "/admin/disputes/refund-1/resolve",
        {
          action: "reject",
          reason: "1234567890",
        },
      ),
    );
  });

  it("lists open reported problems, and decides one only with an answer", async () => {
    api.get.mockResolvedValue({
      data: {
        data: {
          items: [
            {
              id: "p1",
              bookingId: "b1",
              details: "The hall was locked.",
              createdAt: "2026-12-20T00:00:00.000Z",
              booking: {
                endAt: "2026-12-19T00:00:00.000Z",
                totalAmount: "5000",
                user: { name: "Bea" },
                event: { name: "Garden lunch" },
              },
            },
          ],
          page: 1,
          total: 1,
          totalPages: 1,
        },
      },
    });
    api.patch.mockRejectedValueOnce({
      response: { data: { message: "Refund the booking first." } },
    });
    renderPanel();
    fireEvent.click(screen.getByRole("button", { name: /Reported Problems/ }));

    expect(await screen.findByText("The hall was locked.")).toBeVisible();
    expect(api.get).toHaveBeenCalledWith("/admin/booking-problems", {
      params: { status: "open", page: 1 },
    });
    const uphold = screen.getByRole("button", {
      name: "Decide for the client",
    });
    expect(uphold).toBeDisabled();
    fireEvent.change(screen.getByLabelText(/Answer to the client/), {
      target: { value: " Refunded. " },
    });
    fireEvent.click(uphold);
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith("Refund the booking first."),
    );

    fireEvent.click(screen.getByRole("button", { name: "Booking stands" }));
    await waitFor(() =>
      expect(api.patch).toHaveBeenLastCalledWith("/admin/booking-problems/p1", {
        outcome: "dismissed",
        decision: "Refunded.",
      }),
    );
  });
});
