import type { ReactElement } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

import AdminStripeCosts from "@/features/admin/components/AdminStripeCosts";
import AdminSupplierBalances from "@/features/admin/components/AdminSupplierBalances";

const show = (ui: ReactElement) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {ui}
    </QueryClientProvider>,
  );
const balances = (data: object[]) => ({
  data: { data, pagination: { page: 1, totalPages: 1 } },
});

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("AdminSupplierBalances (D21)", () => {
  it("keeps what is owed apart from what is still being taken back", async () => {
    api.get.mockResolvedValue(
      balances([
        {
          supplier: { id: "s1", name: "Gina" },
          currency: "PHP",
          owed: "300.00",
          pending: "50.00",
          payouts: [
            {
              payoutId: "p1",
              paid: "1000.00",
              returned: "200.00",
              owed: "300.00",
              pending: "50.00",
              notes: ["Reversing 300 PHP failed"],
            },
          ],
        },
      ]),
    );
    show(<AdminSupplierBalances />);
    expect(await screen.findByText("Gina")).toBeTruthy();
    expect(screen.getByText("Owes ₱300.00")).toBeTruthy();
    expect(screen.getByText(/₱50.00 still being taken back/)).toBeTruthy();
    expect(screen.getByText(/Paid ₱1,000.00, returned ₱200.00/)).toBeTruthy();
    expect(screen.getByText("Reversing 300 PHP failed")).toBeTruthy();
  });

  it("says when nothing is owed, and lets a failed load be tried again", async () => {
    api.get.mockRejectedValueOnce(new Error("no"));
    api.get.mockResolvedValue(balances([]));
    show(<AdminSupplierBalances />);
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Nothing is owed.")).toBeTruthy();
  });
});

describe("AdminStripeCosts (D20)", () => {
  const answer = (costs: object[], mismatches: object[]) =>
    api.get.mockImplementation((url: string) =>
      Promise.resolve({
        data: {
          data: url === "/admin/stripe-costs" ? { costs } : mismatches,
        },
      }),
    );

  it("shows each kind of cost, and what doesn't match", async () => {
    answer(
      [
        {
          currency: "USD",
          processingCost: "2.90",
          conversionCost: "1.00",
          payoutCost: "0.00",
          disputeCost: "15.00",
          otherCost: "0.00",
          total: "18.90",
        },
      ],
      [
        {
          problem: "payout_not_at_stripe",
          reference: "tr_1",
          ours: "1.55",
          stripe: null,
          at: "2026-12-31T02:00:00Z",
        },
      ],
    );
    show(<AdminStripeCosts />);
    expect(await screen.findByText(/18\.90/)).toBeTruthy();
    expect(screen.getByText(/15\.00/)).toBeTruthy();
    expect(await screen.findByText("Our payout isn't at Stripe")).toBeTruthy();
    expect(screen.getByText(/Ours 1\.55 · Stripe none/)).toBeTruthy();
  });

  it("says when there is nothing to show", async () => {
    answer([], []);
    show(<AdminStripeCosts />);
    expect(await screen.findByText("No costs yet.")).toBeTruthy();
    expect(await screen.findByText("Everything matches.")).toBeTruthy();
  });
});
