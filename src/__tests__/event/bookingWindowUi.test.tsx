import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EventBookingSidebar } from "@/app/event/[eventId]/_components/EventBookingSidebar";
import { BookingWindowFields } from "@/features/event/components/event-builder/BookingWindowFields";
import { useEventBuilderStore } from "@/features/event/store/useEventBuilderStore";
import { useAuthStore } from "@/shared/auth/useAuthStore";

/**
 * The package page holds Reserve back until booking opens for the viewer, and
 * the builder sets the two dates (app#538, api#675). The API stays the
 * authority: these only display its rule.
 */

const push = vi.fn();
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push, replace: vi.fn(), back: vi.fn() }),
}));

const DAY = 24 * 60 * 60 * 1000;
const iso = (offsetDays: number) =>
  new Date(Date.now() + offsetDays * DAY).toISOString();

function signIn(verified: boolean) {
  useAuthStore.setState({
    user: {
      id: "me",
      name: "Ada",
      email: "a@b.co",
      identityVerifiedAt: verified ? "2026-11-01T00:00:00.000Z" : null,
    } as never,
    isAuthenticated: true,
  });
}

const sidebar = (window?: { priorityOpenAt: string | null; publicOpenAt: string | null }) =>
  render(
    <EventBookingSidebar
      eventId="t1"
      price={21000}
      platformFee={1000}
      onCustomExperienceClick={() => {}}
      bookingWindow={window}
    />,
  );

const reserveButtons = () => screen.getAllByRole("button", { name: "Reserve" });

beforeEach(() => {
  push.mockReset();
});

describe("package page booking window", () => {
  it("no window: Reserve works as before and nothing is said", () => {
    signIn(false);
    sidebar({ priorityOpenAt: null, publicOpenAt: null });
    expect(screen.queryByRole("status")).toBeNull();
    for (const b of reserveButtons()) expect(b).toBeEnabled();
    fireEvent.click(reserveButtons()[0]);
    expect(push).toHaveBeenCalledWith("/booking/config?templateId=t1");
  });

  it("an unverified Citizen in the priority window waits, Reserve disabled", () => {
    signIn(false);
    sidebar({ priorityOpenAt: iso(-1), publicOpenAt: iso(3) });
    expect(
      screen.getAllByText(/Citizens with a verified ID can book now\./).length,
    ).toBeGreaterThan(0);
    for (const b of reserveButtons()) expect(b).toBeDisabled();
    fireEvent.click(reserveButtons()[0]);
    expect(push).not.toHaveBeenCalled();
  });

  it("a verified Citizen in the priority window can reserve now", () => {
    signIn(true);
    sidebar({ priorityOpenAt: iso(-1), publicOpenAt: iso(3) });
    expect(
      screen.getAllByText(/Your ID is verified, so you can book now\./).length,
    ).toBeGreaterThan(0);
    for (const b of reserveButtons()) expect(b).toBeEnabled();
  });

  it("before the priority date both wait; unverified sees both dates", () => {
    signIn(false);
    sidebar({ priorityOpenAt: iso(2), publicOpenAt: iso(5) });
    expect(
      screen.getAllByText(/Citizens with a verified ID can book from/).length,
    ).toBeGreaterThan(0);
    for (const b of reserveButtons()) expect(b).toBeDisabled();
  });

  it("after the public date everyone can reserve", () => {
    signIn(false);
    sidebar({ priorityOpenAt: iso(-5), publicOpenAt: iso(-1) });
    expect(screen.queryByRole("status")).toBeNull();
    for (const b of reserveButtons()) expect(b).toBeEnabled();
  });

  it("a verified email alone does not open the priority window", () => {
    useAuthStore.setState({
      user: {
        id: "me",
        name: "Ada",
        email: "a@b.co",
        isEmailVerified: true,
        identityVerifiedAt: null,
      } as never,
      isAuthenticated: true,
    });
    sidebar({ priorityOpenAt: iso(-1), publicOpenAt: iso(3) });
    for (const b of reserveButtons()) expect(b).toBeDisabled();
  });
});

describe("package builder booking window fields", () => {
  beforeEach(() => {
    useEventBuilderStore.getState().reset();
  });

  it("saves the dates in UTC and clears one when emptied", () => {
    render(<BookingWindowFields />);
    fireEvent.change(screen.getByLabelText(/Public opening/), {
      target: { value: "2027-06-08T18:00" },
    });
    expect(useEventBuilderStore.getState().publicOpenAt).toBe(
      new Date("2027-06-08T18:00").toISOString(),
    );
    fireEvent.change(screen.getByLabelText(/Public opening/), {
      target: { value: "" },
    });
    expect(useEventBuilderStore.getState().publicOpenAt).toBeNull();
  });

  it("explains an invalid pair before the API refuses it", () => {
    render(<BookingWindowFields />);
    fireEvent.change(screen.getByLabelText(/Priority opening/), {
      target: { value: "2027-06-01T18:00" },
    });
    expect(screen.getByRole("alert")).toHaveTextContent(
      "A priority opening date needs a public opening date too.",
    );
    fireEvent.change(screen.getByLabelText(/Public opening/), {
      target: { value: "2027-06-08T18:00" },
    });
    expect(screen.queryByRole("alert")).toBeNull();
  });
});
