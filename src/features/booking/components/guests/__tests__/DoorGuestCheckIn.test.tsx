import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const h = vi.hoisted(() => ({
  fetch: vi.fn(),
  checkIn: vi.fn(),
}));

vi.mock("@/features/booking/api/bookings", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchBookingById: h.fetch,
  checkInGuest: h.checkIn,
}));

import { DoorGuestCheckIn } from "../DoorGuestCheckIn";

/** The door team's guest list at check-in, under the scanner. */

const ana = {
  id: "g1",
  firstName: "Ana",
  lastName: "Cruz",
  inviteStatus: "accepted" as const,
  checkedIn: false,
};

const closed = {
  id: "b1",
  guestCount: 3,
  attendeeCount: 1,
  isGuestListLocked: true,
  attendees: [ana],
};

const fail = (status: number, message?: string) =>
  Object.assign(new Error(message ?? "failed"), {
    response: { status, data: { message } },
  });

function setup() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <DoorGuestCheckIn bookingId="b1" />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

async function typeCode(user: ReturnType<typeof userEvent.setup>, code: string) {
  await user.type(await screen.findByLabelText("Guest code"), code);
  await user.click(screen.getByRole("button", { name: "Check in guest" }));
}

beforeEach(() => {
  h.fetch.mockReset().mockResolvedValue(closed);
  h.checkIn.mockReset();
});

describe("DoorGuestCheckIn", () => {
  it("shows the booking's guests with their answer and check-in", async () => {
    setup();
    expect(await screen.findByText("Ana Cruz")).toBeInTheDocument();
    expect(screen.getByText("Coming")).toBeInTheDocument();
    expect(screen.getByText("Not checked in")).toBeInTheDocument();
    expect(h.fetch).toHaveBeenCalledWith("b1");
  });

  it("checks a guest in with their typed code and refreshes the list", async () => {
    h.checkIn.mockResolvedValue({ bookingId: "b1", ...ana, checkedIn: true });
    const user = setup();
    await screen.findByText("Ana Cruz");
    h.fetch.mockResolvedValue({
      ...closed,
      attendees: [{ ...ana, checkedIn: true }],
    });

    await typeCode(user, " TKT-ANA ");

    expect(h.checkIn).toHaveBeenCalledWith("TKT-ANA");
    expect(await screen.findByText("Ana Cruz is checked in.")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.queryByText("Not checked in")).not.toBeInTheDocument(),
    );
    expect(screen.getByLabelText("Guest code")).toHaveValue("");
  });

  it("says a repeat scan is already checked in", async () => {
    h.checkIn.mockRejectedValue(fail(409, "Attendee already checked in"));
    const user = setup();
    await typeCode(user, "TKT-ANA");
    expect(
      await screen.findByText("This guest is already checked in."),
    ).toBeInTheDocument();
  });

  it("says an unknown code isn't recognised", async () => {
    h.checkIn.mockRejectedValue(fail(404, "Invalid ticket code"));
    const user = setup();
    await typeCode(user, "NOPE");
    expect(
      await screen.findByText(/don't recognise that code/i),
    ).toBeInTheDocument();
  });

  it("refuses kindly, without the API's own text", async () => {
    h.checkIn.mockRejectedValue(
      fail(403, "Unauthorized — you are not the host of this event"),
    );
    const user = setup();
    await typeCode(user, "TKT-ANA");
    expect(
      await screen.findByText(/can't check guests in for this event/i),
    ).toBeInTheDocument();
    expect(screen.queryByText(/unauthorized/i)).not.toBeInTheDocument();
  });

  it("says so when the code was for a guest on another booking", async () => {
    h.checkIn.mockResolvedValue({
      bookingId: "b2",
      id: "g9",
      firstName: "Cy",
      lastName: "Tan",
      inviteStatus: "accepted",
      checkedIn: true,
    });
    const user = setup();
    await typeCode(user, "TKT-CY");
    expect(
      await screen.findByText(/Cy Tan is checked in\. They're on a different booking\./),
    ).toBeInTheDocument();
  });

  it("says there is nothing to show yet on an open list, with no code field", async () => {
    h.fetch.mockResolvedValue({
      ...closed,
      isGuestListLocked: false,
      attendees: [],
    });
    setup();
    expect(await screen.findByText(/nothing to show yet/i)).toBeInTheDocument();
    expect(screen.queryByLabelText("Guest code")).not.toBeInTheDocument();
  });

  it("refuses kindly when the viewer may not see the booking", async () => {
    h.fetch.mockRejectedValue(fail(404, "Booking not found"));
    setup();
    expect(
      await screen.findByText("You can't see this booking's guests."),
    ).toBeInTheDocument();
    expect(screen.queryByText(/not found/i)).not.toBeInTheDocument();
  });
});
