import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { VenueClosedDaysPicker } from "../VenueClosedDaysPicker";

// Local noon, so the day is the same in every time zone the tests run in.
const NOW = new Date(2026, 11, 4, 12);

/** The day button for the 1st–31st of the month on screen. */
const dayButton = (n: number) =>
  screen.getByRole("button", {
    name: new RegExp(`\\b${n}, \\d{4}, (Closed by you|Open)$`),
  });

describe("VenueClosedDaysPicker", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("closes an open future day on click", () => {
    const onToggle = vi.fn();
    render(<VenueClosedDaysPicker closedDays={[]} onToggle={onToggle} />);

    fireEvent.click(dayButton(10));

    expect(onToggle).toHaveBeenCalledWith("2026-12-10");
  });

  it("shows closed days as pressed and labels them", () => {
    render(
      <VenueClosedDaysPicker closedDays={["2026-12-10"]} onToggle={vi.fn()} />,
    );

    const closed = dayButton(10);
    expect(closed).toHaveAttribute("aria-pressed", "true");
    expect(closed.getAttribute("aria-label")).toMatch(/Closed by you$/);
    expect(dayButton(11)).toHaveAttribute("aria-pressed", "false");
  });

  it("past days can't be clicked", () => {
    const onToggle = vi.fn();
    render(<VenueClosedDaysPicker closedDays={[]} onToggle={onToggle} />);

    const past = dayButton(3);
    expect(past).toBeDisabled();
    fireEvent.click(past);
    expect(onToggle).not.toHaveBeenCalled();
  });

  it("can't go back before the current month, but can go forward and back", () => {
    render(<VenueClosedDaysPicker closedDays={[]} onToggle={vi.fn()} />);
    const prev = screen.getByRole("button", { name: "Previous month" });

    expect(screen.getByText("December 2026")).toBeInTheDocument();
    expect(prev).toBeDisabled();

    fireEvent.click(screen.getByRole("button", { name: "Next month" }));
    expect(screen.getByText("January 2027")).toBeInTheDocument();
    expect(prev).not.toBeDisabled();

    fireEvent.click(prev);
    expect(screen.getByText("December 2026")).toBeInTheDocument();
  });

  it("counts only the closed days from today on", () => {
    const { rerender } = render(
      <VenueClosedDaysPicker closedDays={[]} onToggle={vi.fn()} />,
    );
    expect(screen.getByText("No days closed")).toBeInTheDocument();

    rerender(
      <VenueClosedDaysPicker
        closedDays={["2026-12-01", "2026-12-10"]}
        onToggle={vi.fn()}
      />,
    );
    expect(screen.getByText("1 day closed")).toBeInTheDocument();

    rerender(
      <VenueClosedDaysPicker
        closedDays={["2026-12-10", "2027-01-02"]}
        onToggle={vi.fn()}
      />,
    );
    expect(screen.getByText("2 days closed")).toBeInTheDocument();
  });
});
