import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BookingGuestsCard } from "../BookingGuestsCard";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

/** Who sees what on the booked event's guest list (mobile#559, mobile#563). */

const ana = { id: "g1", firstName: "Ana", lastName: "Cruz", email: "ana@x.io" };
const live = {
  id: "b1",
  userId: "u1",
  guestCount: 3,
  status: "confirmed",
  startAt: new Date(Date.now() + 86_400_000).toISOString(),
};

function renderCard(booking: object, userId: string) {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <BookingGuestsCard
        booking={{ ...live, ...booking } as typeof live}
        userId={userId}
      />
    </QueryClientProvider>,
  );
}

describe("BookingGuestsCard", () => {
  it("offers the citizen who booked to close a list with guests", () => {
    renderCard({ attendees: [ana], attendeeCount: 1 }, "u1");
    expect(screen.getByRole("button", { name: "Close the list" })).toBeInTheDocument();
  });

  it("not on an empty list", () => {
    renderCard({ attendees: [], attendeeCount: 0 }, "u1");
    expect(screen.queryByRole("button", { name: "Close the list" })).not.toBeInTheDocument();
  });

  it("shows the citizen a closed list they can reopen", () => {
    renderCard(
      { attendees: [ana], attendeeCount: 1, isGuestListLocked: true },
      "u1",
    );
    expect(screen.getByText(/closed\. the host can see the names/i)).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Reopen the list" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /add guest/i })).not.toBeInTheDocument();
  });

  it("can't be reopened once the event has started", () => {
    renderCard(
      {
        attendees: [ana],
        attendeeCount: 1,
        isGuestListLocked: true,
        startAt: new Date(Date.now() - 86_400_000).toISOString(),
      },
      "u1",
    );
    expect(screen.getByText(/closed and can't be changed/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /reopen/i })).not.toBeInTheDocument();
  });

  it("shows the host what the API returned: nothing yet on an open list", () => {
    renderCard({ attendees: [], attendeeCount: 1 }, "host");
    expect(screen.getByText(/still open/i)).toBeInTheDocument();
  });

  it("and the names on a closed one, read-only", () => {
    const { email: _email, ...forDoor } = ana;
    renderCard(
      { attendees: [forDoor], attendeeCount: 1, isGuestListLocked: true },
      "host",
    );
    expect(screen.getByText("Ana Cruz")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });
});
