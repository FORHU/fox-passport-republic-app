import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** app#511: the booking page shows who runs the door. */

const h = vi.hoisted(() => ({ fetch: vi.fn() }));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn(), back: vi.fn() }),
  usePathname: () => "/booking/b1",
}));
vi.mock("@/features/booking/api/bookings", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchBookingById: h.fetch,
  getBookingEditRequest: vi.fn().mockResolvedValue(null),
}));

import BookingDetailClient from "../BookingDetailClient";

const booking = (over: object = {}) => ({
  id: "b1",
  userId: "someone-else",
  status: "confirmed",
  startAt: "2027-01-10T08:00:00.000Z",
  endAt: "2027-01-10T12:00:00.000Z",
  totalAmount: 100,
  payments: [],
  attendees: [],
  venueTransactions: [],
  ...over,
});

function renderPage() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <BookingDetailClient bookingId="b1" />
    </QueryClientProvider>,
  );
}

describe("BookingDetailClient door team", () => {
  beforeEach(() => h.fetch.mockReset());

  it("shows who runs the door when the API sends them", async () => {
    h.fetch.mockResolvedValue(
      booking({ doorTeam: [{ name: "Ana", photo: null, role: "owner" }] }),
    );
    renderPage();
    expect(
      await screen.findByRole("region", { name: "Who runs the door" }),
    ).toHaveTextContent("AnaHost");
  });

  it("shows no door team to someone the API leaves it out for", async () => {
    h.fetch.mockResolvedValue(booking());
    renderPage();
    await screen.findByText("Total");
    expect(screen.queryByText("Who runs the door")).not.toBeInTheDocument();
  });
});
