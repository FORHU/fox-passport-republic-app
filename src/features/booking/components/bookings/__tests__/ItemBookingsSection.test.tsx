import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const h = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: { get: h.get } }));

import { ItemBookingsSection } from "../ItemBookingsSection";

const gear = (id: string, over = {}) => ({
  id,
  asset: { name: `Gear ${id}` },
  startDate: "2099-01-10T00:00:00.000Z",
  endDate: "2099-01-11T00:00:00.000Z",
  status: "confirmed",
  paymentStatus: "paid",
  ...over,
});
const service = (id: string, over = {}) => ({
  id,
  service: { name: `Service ${id}` },
  scheduledDate: "2099-01-05T00:00:00.000Z",
  endDate: null,
  status: "confirmed",
  paymentStatus: "paid",
  ...over,
});
const answer = (assets: object[], services: object[]) =>
  h.get.mockImplementation((url: string) =>
    Promise.resolve({
      data: { data: url === "/asset/bookings" ? assets : services },
    }),
  );
const open = () =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <ItemBookingsSection userId="me" />
    </QueryClientProvider>,
  );
const names = () =>
  screen.getAllByRole("heading", { level: 3 }).map((e) => e.textContent);

describe("ItemBookingsSection", () => {
  beforeEach(() => h.get.mockReset());

  it("lists both kinds, soonest first, each with a way to its page", async () => {
    answer([gear("a")], [service("s")]);
    open();
    expect(await screen.findByText("Gear a")).toBeInTheDocument();
    expect(names()).toEqual(["Service s", "Gear a"]);
    expect(
      screen.getByRole("link", { name: "View booking: Gear a" }),
    ).toHaveAttribute("href", "/booking/fulfillment/asset/a");
    expect(
      screen.getByRole("link", { name: "View booking: Service s" }),
    ).toHaveAttribute("href", "/booking/fulfillment/service/s");
    // Only their own, not the bookings on their listings.
    expect(h.get).toHaveBeenCalledWith("/asset/bookings", {
      params: { userId: "me" },
    });
  });

  it("keeps one whose day passed until it is confirmed", async () => {
    answer([gear("late", { startDate: "2020-01-01", endDate: null })], []);
    open();
    expect(await screen.findByText("Gear late")).toBeInTheDocument();
  });

  it("opens past ones on request, without checkouts nobody paid", async () => {
    answer(
      [
        gear("refunded", { status: "cancelled", paymentStatus: "refunded" }),
        gear("left", { status: "cancelled", paymentStatus: "pending" }),
        gear("expired", {
          status: "pending",
          paymentStatus: "pending",
          startDate: "2020-01-01",
        }),
      ],
      [],
    );
    open();
    expect(await screen.findByText("Nothing coming up.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Show past (1)" }));
    expect(names()).toEqual(["Gear refunded"]);
  });

  it("says when an unfinished one isn't paid", async () => {
    answer([], [service("s", { status: "pending", paymentStatus: "pending" })]);
    open();
    expect(await screen.findByText(/Not paid/)).toBeInTheDocument();
  });

  it("shows nothing without any", async () => {
    answer([], []);
    const { container } = open();
    await vi.waitFor(() => expect(h.get).toHaveBeenCalledTimes(2));
    expect(container).toBeEmptyDOMElement();
  });

  it("says when it can't load, and tries again", async () => {
    h.get.mockRejectedValueOnce(new Error("offline"));
    h.get.mockResolvedValue({ data: { data: [] } });
    open();
    expect(await screen.findByRole("alert")).toHaveTextContent("Couldn't load");
    answer([gear("a")], []);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("Gear a")).toBeInTheDocument();
  });
});
