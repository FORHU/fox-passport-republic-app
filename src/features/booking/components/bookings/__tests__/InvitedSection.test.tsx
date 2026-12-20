import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

/** The events a person is invited to, on /booking (app#607). */

const h = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn(), error: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({
  default: { get: h.get, patch: h.patch },
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: h.error } }));

import { InvitedSection } from "../InvitedSection";

const row = (over = {}) => ({
  attendeeId: "g1",
  bookingId: "b1",
  state: "invited",
  canAnswer: true,
  startAt: "2099-01-10T08:00:00.000Z",
  endAt: "2099-01-10T12:00:00.000Z",
  event: { name: "Garden lunch", category: "other", photoUrl: null },
  place: { name: "Bea's garden", city: "Makati" },
  hostFirstName: "Bea",
  respondedAt: null,
  ...over,
});
const answers = (data: object[], totalPages = 1) => ({
  data: { data, pagination: { total: data.length, totalPages } },
});
const open = (when: "upcoming" | "past" = "upcoming") =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <InvitedSection userId="me" when={when} />
    </QueryClientProvider>,
  );

describe("InvitedSection", () => {
  beforeEach(() => {
    h.get.mockReset().mockResolvedValue(answers([row()]));
    h.patch.mockReset().mockResolvedValue({});
    h.error.mockReset();
  });

  it("asks for an answer and sends it", async () => {
    open();
    expect(await screen.findByText(/From Bea/)).toHaveTextContent(
      "Bea's garden, Makati",
    );
    fireEvent.click(
      screen.getByRole("button", {
        name: "Accept the invitation to Garden lunch",
      }),
    );
    await waitFor(() =>
      expect(h.patch).toHaveBeenCalledWith("/bookings/attendees/g1/respond", {
        status: "accepted",
      }),
    );
    await waitFor(() => expect(h.get).toHaveBeenCalledTimes(2));
  });

  it("says when the answer didn't go through, and reads the list again", async () => {
    h.patch.mockRejectedValue({
      response: { status: 409, data: { message: "This event has started." } },
    });
    open();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Decline the invitation to Garden lunch",
      }),
    );
    await waitFor(() => expect(h.error).toHaveBeenCalled());
    await waitFor(() => expect(h.get).toHaveBeenCalledTimes(2));
  });

  it.each([
    ["going", "You're going"],
    ["declined", "You can't make it"],
    ["checked_in", "Checked in"],
    ["cancelled", "Cancelled"],
  ])("has words for %s, and opens the event", async (state, words) => {
    h.get.mockResolvedValue(answers([row({ state, canAnswer: false })]));
    open();
    expect(await screen.findByText(words)).toBeVisible();
    expect(screen.getByRole("link", { name: /View event/ })).toHaveAttribute(
      "href",
      "/booking/b1",
    );
    expect(screen.queryByRole("button")).toBeNull();
  });

  it.each([
    ["awaiting_host", "Waiting for the host"],
    ["host_declined", "The host didn't approve your account"],
  ])("opens nothing while %s", async (state, words) => {
    h.get.mockResolvedValue(
      answers([
        row({
          state,
          canAnswer: false,
          attendeeId: null,
          bookingId: null,
          place: null,
        }),
      ]),
    );
    open();
    expect(await screen.findByText(words)).toBeVisible();
    expect(screen.queryByRole("link")).toBeNull();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("shows an event in a state it doesn't know without guessing", async () => {
    h.get.mockResolvedValue(answers([row({ state: "new", canAnswer: true })]));
    open();
    expect(await screen.findByRole("link", { name: /View/ })).toBeVisible();
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("reads the next page on request", async () => {
    h.get
      .mockResolvedValueOnce(answers([row()], 2))
      .mockResolvedValueOnce(
        answers([row({ attendeeId: "g2", bookingId: "b2" })], 2),
      );
    open("past");
    expect(await screen.findByText("You didn't answer")).toBeVisible();
    fireEvent.click(screen.getByRole("button", { name: "Show more" }));
    await waitFor(() =>
      expect(screen.getAllByRole("listitem")).toHaveLength(2),
    );
    expect(screen.queryByRole("button", { name: "Show more" })).toBeNull();
  });

  it("stays out with no invitations, or an API without the endpoint", async () => {
    h.get.mockRejectedValue({ response: { status: 404 } });
    const { container } = open();
    await waitFor(() => expect(h.get).toHaveBeenCalled());
    await new Promise((r) => setTimeout(r, 20));
    expect(container).toBeEmptyDOMElement();
  });

  it("offers another try after a real failure", async () => {
    h.get.mockRejectedValueOnce(new Error("Network Error"));
    open();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    expect(await screen.findByText(/From Bea/)).toBeVisible();
  });
});
