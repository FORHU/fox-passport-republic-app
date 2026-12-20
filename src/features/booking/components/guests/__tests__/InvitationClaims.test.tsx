import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** Who may use a guest's invitation: the booker's side (api#840). */

const h = vi.hoisted(() => ({
  get: vi.fn(),
  patch: vi.fn(),
  toast: { error: vi.fn(), success: vi.fn() },
}));
vi.mock("@/shared/lib/axios", () => ({
  default: { get: h.get, patch: h.patch },
}));
vi.mock("sonner", () => ({ toast: h.toast }));

import { BookingGuestsCard } from "../BookingGuestsCard";

const claim = {
  id: "c1",
  attendeeId: "g1",
  guestName: "Ana Cruz",
  requester: { name: "Maria Santos", photo: null, email: "m***@x.io" },
  requestedAt: new Date().toISOString(),
};
const booking = {
  id: "b1",
  userId: "u1",
  guestCount: 3,
  status: "confirmed",
  startAt: new Date(Date.now() + 86_400_000).toISOString(),
  attendees: [{ id: "g1", firstName: "Ana", lastName: "Cruz" }],
  attendeeCount: 1,
  isGuestListLocked: true,
};

const renderFor = (userId: string) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <BookingGuestsCard booking={booking} userId={userId} />
    </QueryClientProvider>,
  );

beforeEach(() => {
  vi.clearAllMocks();
  h.get.mockReset().mockResolvedValue({ data: { data: [claim] } });
  h.patch.mockReset().mockResolvedValue({ data: { success: true } });
});

describe("InvitationClaims", () => {
  it.each([
    ["Approve", "approved"],
    ["Decline", "declined"],
  ])("%s sends it once, and the request goes away", async (name, decision) => {
    renderFor("u1");
    expect(await screen.findByText("Is this Ana Cruz?")).toBeInTheDocument();
    expect(screen.getByText(/m\*\*\*@x\.io/)).toBeInTheDocument();
    h.get.mockResolvedValue({ data: { data: [] } });
    await userEvent.click(screen.getByRole("button", { name }));
    expect(h.patch).toHaveBeenCalledExactlyOnceWith(
      "/bookings/invitation-claims/c1",
      { decision },
    );
    await waitFor(() =>
      expect(screen.queryByText("Is this Ana Cruz?")).toBeNull(),
    );
    expect(h.toast.success).toHaveBeenCalled();
  });

  it("says why when it was answered already, and reads the list again", async () => {
    renderFor("u1");
    await screen.findByText("Is this Ana Cruz?");
    h.patch.mockRejectedValue({
      isAxiosError: true,
      response: {
        status: 409,
        data: { message: "This request was already answered." },
      },
    });
    h.get.mockResolvedValue({ data: { data: [] } });
    await userEvent.click(screen.getByRole("button", { name: "Approve" }));
    await waitFor(() => expect(h.toast.error).toHaveBeenCalled());
    await waitFor(() =>
      expect(screen.queryByText("Is this Ana Cruz?")).toBeNull(),
    );
  });

  it("nothing for anyone but the citizen who booked, who isn't even asked", async () => {
    renderFor("host");
    expect(screen.getByText("Ana Cruz")).toBeInTheDocument();
    expect(h.get).not.toHaveBeenCalled();
  });

  it("nothing on an API that doesn't have it yet", async () => {
    h.get.mockRejectedValue({ response: { status: 404 } });
    renderFor("u1");
    await waitFor(() => expect(h.get).toHaveBeenCalled());
    expect(
      screen.queryByRole("region", { name: "Invitation requests" }),
    ).toBeNull();
  });
});
