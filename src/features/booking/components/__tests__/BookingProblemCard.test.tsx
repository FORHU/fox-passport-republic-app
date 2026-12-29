import "@testing-library/jest-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("@/shared/lib/realtime", () => ({ pollWhileVisible: false }));

import BookingProblemCard from "../BookingProblemCard";

const problem = {
  id: "p1",
  bookingId: "b1",
  details: "The hall was locked.",
  status: "open",
  createdAt: "2026-12-20T00:00:00.000Z",
};
const answer = (problems: object[]) =>
  api.get.mockResolvedValue({ data: { data: problems } });
const show = (status = "completed") =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <BookingProblemCard bookingId="b1" status={status} />
    </QueryClientProvider>,
  );

/** api#1000: a problem with an event, venue or package booking. */
describe("BookingProblemCard", () => {
  beforeEach(() => vi.clearAllMocks());

  it("sends what went wrong, then shows it is being reviewed", async () => {
    answer([]);
    show();
    fireEvent.click(
      await screen.findByRole("button", { name: "Report a problem" }),
    );
    const field = screen.getByLabelText("What went wrong?");
    expect(field).toHaveFocus();
    const send = screen.getByRole("button", { name: "Send report" });
    expect(send).toBeDisabled();

    api.post.mockResolvedValue({ data: { data: problem } });
    answer([problem]);
    fireEvent.change(field, { target: { value: " The hall was locked. " } });
    fireEvent.click(send);

    expect(await screen.findByText("Being reviewed")).toBeVisible();
    expect(
      screen.getByRole("heading", { name: "Problem with this booking?" }),
    ).toHaveFocus();
    expect(api.post).toHaveBeenCalledWith("/bookings/b1/problems", {
      details: "The hall was locked.",
    });
    expect(
      screen.queryByRole("button", { name: "Report a problem" }),
    ).toBeNull();
  });

  it("keeps keyboard focus in the card after 'Not now'", async () => {
    answer([]);
    show();
    fireEvent.click(
      await screen.findByRole("button", { name: "Report a problem" }),
    );
    fireEvent.click(screen.getByRole("button", { name: "Not now" }));
    expect(
      screen.getByRole("heading", { name: "Problem with this booking?" }),
    ).toHaveFocus();
  });

  it("says why the API refused, and keeps what was written", async () => {
    answer([]);
    api.post.mockRejectedValue({
      response: { data: { message: "The time to report is over." } },
    });
    show();
    fireEvent.click(
      await screen.findByRole("button", { name: "Report a problem" }),
    );
    fireEvent.change(screen.getByLabelText("What went wrong?"), {
      target: { value: "Late" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Send report" }));
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "The time to report is over.",
    );
    expect(screen.getByLabelText("What went wrong?")).toHaveValue("Late");
  });

  it("shows the team's answer, and takes a new report after it", async () => {
    answer([{ ...problem, status: "dismissed", decision: "It was open." }]);
    show();
    expect(await screen.findByText(/It was open\./)).toBeVisible();
    expect(
      screen.getByRole("button", { name: "Report a problem" }),
    ).toBeVisible();
  });

  it.each(["pending", "cancelled"])("offers nothing when %s", async (s) => {
    answer([]);
    const { container } = show(s);
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
  });

  it("offers nothing while the API can't take reports, and a retry when it fails", async () => {
    api.get.mockRejectedValue({ response: { status: 404 } });
    const { container, unmount } = show();
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    await waitFor(() => expect(container).toBeEmptyDOMElement());
    unmount();

    api.get.mockRejectedValue(new Error("Network Error"));
    show();
    expect(await screen.findByRole("alert")).toBeVisible();
    answer([]);
    fireEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(
      await screen.findByRole("button", { name: "Report a problem" }),
    ).toBeVisible();
  });
});
