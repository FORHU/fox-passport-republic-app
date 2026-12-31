import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: () => ({ user: { id: "client" } }),
}));

import { EventLineItemsPanel } from "../EventLineItemsPanel";

const answers = (prices: () => Promise<unknown>) =>
  api.get.mockImplementation((url: string) => {
    if (url.endsWith("/items/prices")) return prices();
    if (url === "/asset/browse") {
      return Promise.resolve({
        data: {
          data: [
            { id: "a1", name: "Speaker", price: 1000, billingRate: "daily" },
          ],
        },
      });
    }
    if (url === "/event-requests/e1") {
      return Promise.resolve({
        data: {
          data: {
            clientId: "client",
            bookings: [{ id: "b1" }],
            serviceTransactions: [
              {
                id: "t1",
                service: { name: "Catering" },
                agreedPrice: 5000,
                commissionAmount: 500,
                platformFeeAmount: 250,
                processingFeeAmount: 150,
                status: "approved",
              },
            ],
          },
        },
      });
    }
    return Promise.reject(new Error(url));
  });
const show = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <EventLineItemsPanel eventId="e1" />
    </QueryClientProvider>,
  );
const pricesAsked = () =>
  api.get.mock.calls.filter(([url]) => url.endsWith("/items/prices")).length;

describe("EventLineItemsPanel", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows full prices before adding, and refreshes them after", async () => {
    answers(() =>
      Promise.resolve({
        data: {
          data: {
            items: [
              {
                itemId: "a1",
                currency: "PHP",
                amount: 2360,
                newTotalAmount: 8260,
              },
            ],
          },
        },
      }),
    );
    api.post.mockResolvedValue({ data: { data: { id: "t2" } } });
    show();
    expect(await screen.findByText("₱5,900.00")).toBeTruthy();
    fireEvent.click(screen.getByText("Add from marketplace"));
    expect(await screen.findByText(/₱2,360.00 in\s+total/)).toBeTruthy();
    fireEvent.click(screen.getByLabelText("Add Speaker"));
    await waitFor(() => expect(pricesAsked()).toBe(2));
    expect(api.post.mock.calls[0][0]).toBe("/bookings/b1/items");
  });

  it("doesn't let an item be added while its full price is unknown", async () => {
    answers(() => Promise.reject(new Error("down")));
    show();
    fireEvent.click(await screen.findByText("Add from marketplace"));
    expect(await screen.findByText("Try again")).toBeTruthy();
    const add = screen.getByLabelText("Add Speaker") as HTMLButtonElement;
    expect(add.disabled).toBe(true);
  });
});
