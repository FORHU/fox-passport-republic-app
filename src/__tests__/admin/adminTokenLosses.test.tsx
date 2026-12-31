import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

import AdminTokenLosses from "@/features/admin/components/AdminTokenLosses";

const entry = (over: object) => ({
  id: "l1",
  userName: "Ana",
  kind: "token_pack",
  units: 200,
  amount: "40.00",
  currency: "PHP",
  createdAt: "2026-12-31T02:00:00Z",
  ...over,
});
const answer = (entries: object[], total: string) => ({
  data: {
    data: { entries, total, currency: "PHP" },
    pagination: { page: 1, total: entries.length, totalPages: 1 },
  },
});
const show = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <AdminTokenLosses />
    </QueryClientProvider>,
  );

describe("AdminTokenLosses", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows each loss, the ones undone, and the total", async () => {
    api.get.mockResolvedValue(
      answer(
        [
          entry({}),
          entry({
            id: "l2",
            userName: null,
            kind: "voice_package",
            units: -1,
            amount: "-2.00",
          }),
        ],
        "38.00",
      ),
    );
    show();
    expect(await screen.findByText("Ana")).toBeTruthy();
    expect(screen.getByText(/200 Tokens spent/)).toBeTruthy();
    expect(screen.getByText("Deleted account")).toBeTruthy();
    expect(screen.getByText(/1 voice message recovered/)).toBeTruthy();
    expect(screen.getByText(/Loss undone .*2/)).toBeTruthy();
    expect(screen.getByText(/38/)).toBeTruthy();
  });

  it("offers another try when it can't load", async () => {
    api.get.mockRejectedValueOnce(new Error("down"));
    show();
    const again = await screen.findByRole("button", { name: "Try again" });
    api.get.mockResolvedValue(answer([], "0.00"));
    fireEvent.click(again);
    expect(await screen.findByText("No losses.")).toBeTruthy();
  });
});
