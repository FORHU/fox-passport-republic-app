import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import AvailabilityCalendar from "../AvailabilityCalendar";

// 20:00 UTC: already the next day anywhere east of UTC+4 (Manila is UTC+8),
// so a calendar reading "today" in UTC would call the local today past.
const NOW = new Date("2026-11-16T20:00:00Z");
const local = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

const dayButton = (n: number) =>
  screen
    .getAllByRole("button")
    .find((b) => b.textContent === String(n)) as HTMLButtonElement;

describe("AvailabilityCalendar", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("takes today from the local date, not UTC", () => {
    const onChange = vi.fn();
    render(
      <AvailabilityCalendar
        mode="single"
        value=""
        onChange={onChange}
        bookedDates={[]}
      />,
    );
    const today = dayButton(new Date(NOW).getDate());
    expect(today).not.toBeDisabled();
    expect(today.className).toContain("ring-1");
    fireEvent.click(today);
    expect(onChange).toHaveBeenCalledWith(local(new Date(NOW)));
  });

  it("shows a provider's day off gray, apart from red booked days, and can't pick it", () => {
    const onChange = vi.fn();
    render(
      <AvailabilityCalendar
        mode="multi"
        values={[]}
        onChange={onChange}
        bookedDates={["2026-11-25"]}
        offDates={["2026-11-26"]}
      />,
    );
    const booked = dayButton(25);
    const off = dayButton(26);
    expect(booked.className).toContain("text-red-400/50");
    expect(off.className).toContain("line-through");
    expect(off.className).not.toContain("text-red-400");
    expect(off).toBeDisabled();
    expect(screen.getByText("Day off")).toBeInTheDocument();
    fireEvent.click(off);
    expect(onChange).not.toHaveBeenCalled();
  });

  it("has no Day off legend when there are none", () => {
    render(
      <AvailabilityCalendar
        mode="multi"
        values={[]}
        onChange={vi.fn()}
        bookedDates={[]}
      />,
    );
    expect(screen.queryByText("Day off")).toBeNull();
  });
});
