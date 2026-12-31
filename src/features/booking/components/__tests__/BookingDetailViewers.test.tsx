import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** app#605: the booking page for the booker, the host and an invited guest. */

const h = vi.hoisted(() => ({ fetch: vi.fn(), user: { id: "guest" } }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  usePathname: () => "/booking/b1",
}));
vi.mock("@/shared/auth/useAuthStore", () => ({
  onAccountChange: vi.fn(),
  useAuthStore: (pick?: (s: object) => unknown) =>
    pick ? pick({ user: h.user }) : { user: h.user },
}));
vi.mock("@/features/booking/api/bookings", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchBookingById: h.fetch,
  getBookingEditRequest: vi.fn().mockResolvedValue(null),
}));

import BookingDetailClient from "../BookingDetailClient";

const booking = {
  id: "b1",
  userId: "booker",
  user: { id: "booker", name: "Bea Booker", email: "bea@x.io" },
  status: "confirmed",
  startAt: "2099-01-10T08:00:00.000Z",
  endAt: "2099-01-10T12:00:00.000Z",
  totalAmount: 5000,
  payments: [],
  guestCount: 3,
  attendees: [
    { id: "g1", userId: "guest", firstName: "Ana", lastName: "Cruz" },
  ],
  venueTransactions: [],
  event: { id: "e1", name: "Garden lunch", host: { id: "host" }, place: null },
};

const open = (as: string) => {
  h.user = { id: as };
  return render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <BookingDetailClient
        bookingId="b1"
        messageAction={() => <button>Message</button>}
        personalQr={() => <p>My QR</p>}
      />
    </QueryClientProvider>,
  );
};

describe("BookingDetailClient by viewer", () => {
  beforeEach(() => {
    h.fetch.mockReset().mockResolvedValue(booking);
  });

  it("leaves what it cost and who paid out for an invited guest", async () => {
    open("guest");
    await screen.findByRole("heading", { name: "Garden lunch" });
    expect(screen.queryByText("Invoice")).toBeNull();
    expect(screen.queryByText("Total Amount")).toBeNull();
    expect(screen.queryByText("bea@x.io")).toBeNull();
    expect(screen.queryByRole("button", { name: "Message" })).toBeNull();
  });

  it.each(["booker", "host"])("keeps them for the %s", async (who) => {
    open(who);
    expect(await screen.findByText("Invoice")).toBeInTheDocument();
    expect(screen.getByText("bea@x.io")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Message" })).toBeVisible();
  });

  it("shows no price to a helper or a venue's team, and the Mayor their own", async () => {
    const { totalAmount: _t, payments: _p, ...basics } = booking;
    const line = { id: "l1", venueId: "v1", venue: { name: "Sky Hall" } };
    h.fetch.mockResolvedValue({
      ...basics,
      user: { id: "booker", name: "Bea Booker" },
      venueTransactions: [line],
    });
    const view = open("helper");
    await screen.findByRole("heading", { name: "Garden lunch", level: 1 });
    expect(screen.queryByText("Invoice")).toBeNull();
    expect(screen.queryByText("Total Amount")).toBeNull();
    expect(screen.queryByText(/₱/)).toBeNull();
    view.unmount();

    h.fetch.mockResolvedValue({
      ...basics,
      venueTransactions: [{ ...line, agreedPrice: "1200" }],
    });
    open("mayor");
    expect(await screen.findByText("Your venue")).toBeVisible();
    expect(screen.getByText(/1,200/)).toBeVisible();
    expect(screen.queryByText("Invoice")).toBeNull();
  });

  it("offers adding items to a package that only has a venue, not to a venue alone", async () => {
    const line = { id: "l1", venueId: "v1", venue: { name: "Sky Hall" } };
    const show = (event: object) => {
      h.fetch.mockResolvedValue({
        ...booking,
        status: "pending",
        venueTransactions: [line],
        event: { ...booking.event, ...event },
      });
      h.user = { id: "booker" };
      return render(
        <QueryClientProvider
          client={
            new QueryClient({ defaultOptions: { queries: { retry: false } } })
          }
        >
          <BookingDetailClient
            bookingId="b1"
            messageAction={() => null}
            personalQr={() => null}
            bookedItems={(id: string) => <p>Items of {id}</p>}
          />
        </QueryClientProvider>,
      );
    };
    const view = show({ templateId: "t1" });
    expect(await screen.findByText("Items of e1")).toBeVisible();
    view.unmount();
    show({ templateId: null });
    await screen.findByRole("heading", { name: "Garden lunch", level: 1 });
    expect(screen.queryByText("Items of e1")).toBeNull();
  });

  it("tries again for real after a failure", async () => {
    h.fetch.mockRejectedValueOnce(new Error("Network Error"));
    open("booker");
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("heading", { name: "Garden lunch", level: 1 }),
    ).toBeInTheDocument();
  });

  it("doesn't claim a booking is gone when it may be someone else's", async () => {
    h.fetch.mockRejectedValue({ response: { status: 404 } });
    open("stranger");
    expect(
      await screen.findByRole("heading", {
        name: "Booking not found",
        level: 1,
      }),
    ).toBeInTheDocument();
    expect(screen.getByText(/belongs to another account/i)).toBeVisible();
  });

  it("lets a guest answer, and shows their QR only after a yes", async () => {
    const as = (inviteStatus: string) => ({
      ...booking,
      attendees: [{ ...booking.attendees[0], inviteStatus }],
    });
    h.fetch.mockResolvedValue(as("pending"));
    const view = open("guest");
    expect(
      await screen.findByRole("button", { name: "I'm going" }),
    ).toBeVisible();
    expect(screen.queryByText("My QR")).toBeNull();
    view.unmount();
    h.fetch.mockResolvedValue(as("accepted"));
    open("guest");
    expect(await screen.findByText("My QR")).toBeVisible();
    expect(screen.getByText(/QR on your profile/)).toBeVisible();
  });

  it.each(["booker", "host"])("has no guest pass for the %s", async (who) => {
    open(who);
    await screen.findByText("Invoice");
    expect(screen.queryByText("My QR")).toBeNull();
  });
});
