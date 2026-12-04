import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  ProviderDashboard,
  ProviderLineItem,
} from "@/features/event/api/marketplaceItems";
import { localDay } from "@/shared/lib/eventEdit";

/**
 * app#318: a Provider or Mayor declines a booked event until it is paid.
 * api#476: saying no asks why, with a note, and a venue can block the day.
 */

const h = vi.hoisted(() => ({
  fetch: vi.fn(),
  review: vi.fn(),
  block: vi.fn(),
  toastSuccess: vi.fn(),
  toastError: vi.fn(),
  toastWarning: vi.fn(),
}));

vi.mock("@/features/event/api/marketplaceItems", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchProviderMarketplaceItems: h.fetch,
  reviewLineItem: h.review,
}));
vi.mock("@/features/venue/api/venues", () => ({ blockVenueDate: h.block }));
vi.mock("sonner", () => ({
  toast: {
    success: h.toastSuccess,
    error: h.toastError,
    warning: h.toastWarning,
  },
}));

import ProviderMarketplaceRequestsClient from "../ProviderMarketplaceRequestsClient";

const START = "2026-12-05T10:00:00Z";

const row = (over: Partial<ProviderLineItem>): ProviderLineItem => ({
  id: "tx",
  status: "approved",
  agreedPrice: 1000,
  booking: { status: "pending" },
  event: { name: "Garden wedding", startAt: START },
  ...over,
});

const dashboard = (over: Partial<ProviderDashboard>): ProviderDashboard => ({
  assets: [],
  services: [],
  venues: [],
  summary: { totalPending: 0, totalApproved: 0 },
  ...over,
});

const hall = () =>
  dashboard({
    venues: [row({ id: "v1", venueId: "venue-1", venue: { name: "Grand Hall" } })],
  });

beforeEach(() => {
  vi.clearAllMocks();
  h.review.mockResolvedValue({});
  h.block.mockResolvedValue(undefined);
});

describe("ProviderMarketplaceRequestsClient", () => {
  it("names a Mayor's venue row, and offers Decline only while unpaid", async () => {
    h.fetch.mockResolvedValue(
      dashboard({
        venues: [row({ id: "v1", venue: { name: "Grand Hall" } })],
        assets: [
          row({
            id: "a1",
            asset: { name: "Paid speakers" },
            booking: { status: "confirmed" },
          }),
          row({
            id: "a2",
            status: "pending_provider_confirmation",
            asset: { name: "New request" },
          }),
        ],
      }),
    );
    render(<ProviderMarketplaceRequestsClient />);

    const hallRow = (await screen.findByText("Grand Hall")).closest("div")!
      .parentElement!;
    expect(
      within(hallRow).getByRole("button", { name: "Decline" }),
    ).toBeInTheDocument();

    const paid = screen.getByText("Paid speakers").closest("div")!
      .parentElement!;
    expect(within(paid).queryByRole("button", { name: "Decline" })).toBeNull();
    expect(within(paid).getByText("Paid")).toBeInTheDocument();

    // A new request keeps its Confirm / Decline (reject), not the booked one.
    const request = screen.getByText("New request").closest("div")!
      .parentElement!;
    expect(
      within(request).getByRole("button", { name: "Confirm" }),
    ).toBeInTheDocument();
  });

  it("offers Decline on a booked line with no booking attached yet, like the API", async () => {
    h.fetch.mockResolvedValue(
      dashboard({
        venues: [
          row({ id: "v1", booking: null, venue: { name: "Grand Hall" } }),
        ],
      }),
    );
    render(<ProviderMarketplaceRequestsClient />);

    const hallRow = (await screen.findByText("Grand Hall")).closest("div")!
      .parentElement!;
    expect(
      within(hallRow).getByRole("button", { name: "Decline" }),
    ).toBeInTheDocument();
    expect(within(hallRow).queryByText("Paid")).toBeNull();
  });

  it("asks why, sends the reason and note, and blocks the venue's day", async () => {
    h.fetch.mockResolvedValue(hall());
    render(<ProviderMarketplaceRequestsClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Decline" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Why can't Grand Hall host this?",
    });
    expect(within(dialog).getByText(/Garden wedding/)).toBeInTheDocument();

    await userEvent.click(within(dialog).getByLabelText("Closed that day"));
    await userEvent.type(
      within(dialog).getByLabelText(/Note/),
      "Renovations that week",
    );
    expect(
      within(dialog).getByLabelText(/Also block .* on my calendar/),
    ).toBeChecked();
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Decline this booking" }),
    );

    await waitFor(() =>
      expect(h.review).toHaveBeenCalledWith("v1", "venue", "decline", {
        reason: "closed",
        note: "Renovations that week",
      }),
    );
    await waitFor(() =>
      expect(h.block).toHaveBeenCalledWith("venue-1", localDay(START)),
    );
    expect(h.toastSuccess).toHaveBeenCalledWith(
      "You declined. The host and the citizen were told.",
    );
    expect(h.toastWarning).not.toHaveBeenCalled();
  });

  it("leaves the day open when the venue unticks the box", async () => {
    h.fetch.mockResolvedValue(hall());
    render(<ProviderMarketplaceRequestsClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Decline" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByLabelText("Already booked that day"));
    await userEvent.click(within(dialog).getByLabelText(/Also block/));
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Decline this booking" }),
    );

    await waitFor(() =>
      expect(h.review).toHaveBeenCalledWith("v1", "venue", "decline", {
        reason: "already_booked",
        note: "",
      }),
    );
    expect(h.block).not.toHaveBeenCalled();
  });

  it("keeps the decline when blocking the day fails, and says to block it", async () => {
    h.fetch.mockResolvedValue(hall());
    h.block.mockRejectedValue(new Error("network"));
    render(<ProviderMarketplaceRequestsClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Decline" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByLabelText("Already booked that day"));
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Decline this booking" }),
    );

    await waitFor(() =>
      expect(h.toastWarning).toHaveBeenCalledWith(
        expect.stringMatching(/Block it from your venue's calendar/),
      ),
    );
    expect(h.toastSuccess).toHaveBeenCalled();
    expect(h.toastError).not.toHaveBeenCalled();
    await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  });

  it("asks why when a Provider rejects a new request, without a day to block", async () => {
    h.fetch.mockResolvedValue(
      dashboard({
        services: [
          row({
            id: "s1",
            status: "pending_provider_confirmation",
            service: { name: "DJ set" },
          }),
        ],
      }),
    );
    render(<ProviderMarketplaceRequestsClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Decline" }));
    const dialog = await screen.findByRole("dialog", {
      name: "Why can't DJ set host this?",
    });
    expect(within(dialog).getByLabelText("Not available that day")).toBeInTheDocument();
    expect(within(dialog).queryByLabelText(/Also block/)).toBeNull();

    await userEvent.click(within(dialog).getByLabelText("Doesn't suit this event"));
    await userEvent.click(within(dialog).getByRole("button", { name: "Decline" }));

    await waitFor(() =>
      expect(h.review).toHaveBeenCalledWith("s1", "service", "reject", {
        reason: "not_suitable",
        note: "",
      }),
    );
    expect(h.toastSuccess).toHaveBeenCalledWith("Declined. They've been told.");
  });

  it("shows the API's reason when the booking was paid meanwhile", async () => {
    h.fetch.mockResolvedValue(
      dashboard({ services: [row({ id: "s1", service: { name: "DJ set" } })] }),
    );
    h.review.mockRejectedValue({
      response: {
        status: 409,
        data: {
          message: "This booking is paid, so it can't be declined.",
          code: "DECLINE_AFTER_PAYMENT",
        },
      },
    });
    render(<ProviderMarketplaceRequestsClient />);

    await userEvent.click(await screen.findByRole("button", { name: "Decline" }));
    const dialog = await screen.findByRole("dialog");
    await userEvent.click(within(dialog).getByLabelText("Already booked that day"));
    await userEvent.click(
      within(dialog).getByRole("button", { name: "Decline this booking" }),
    );

    await waitFor(() =>
      expect(h.toastError).toHaveBeenCalledWith(
        "This booking is paid, so it can't be declined.",
      ),
    );
    // The dialog stays open, and the list is read again.
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    await waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(2));
  });
});
