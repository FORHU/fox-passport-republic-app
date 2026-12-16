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
});
