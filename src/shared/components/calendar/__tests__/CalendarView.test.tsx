import "@testing-library/jest-dom";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import type { CalendarRole } from "@/shared/api/calendar";
import type { CalendarBooking } from "@/shared/hooks/useCalendarBookings";

const mockUseCalendarBookings = vi.hoisted(() => vi.fn());

vi.mock("@/shared/hooks/useCalendarBookings", () => ({
  useCalendarBookings: mockUseCalendarBookings,
}));

import {
  CALENDAR_ROLE_META,
  CalendarView,
} from "@/shared/components/calendar/CalendarView";

const ALL_ROLES: CalendarRole[] = [
  "guest",
  "host",
  "organizer",
  "venue",
  "supplier",
];

// Canonical light/dark role hex values shared with mobile FoxColors (app#526).
const EXPECTED_DARK_HEX: Record<CalendarRole, string> = {
  guest: "#FFD76B",
  host: "#FFB3B5",
  organizer: "#C9BEFF",
  venue: "#A9C2FF",
  supplier: "#7FE8B4",
};

const EXPECTED_LIGHT_HEX: Record<CalendarRole, string> = {
  guest: "#7A5600",
  host: "#A8222D",
  organizer: "#5B47C9",
  venue: "#1F4FBF",
  supplier: "#137A4A",
};

const makeBooking = (
  id: string,
  role: CalendarRole,
  title: string,
): CalendarBooking => {
  const now = new Date();
  const start = new Date(
    now.getFullYear(),
    now.getMonth(),
    now.getDate(),
    10,
    0,
  );
  const end = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 12, 0);
  return {
    id,
    title,
    startDate: start,
    endDate: end,
    status: "confirmed",
    type: "event",
    role,
    href: null,
  };
};

describe("CalendarView role colours (app#526)", () => {
  beforeEach(() => {
    mockUseCalendarBookings.mockReset();
    Object.defineProperty(window, "matchMedia", {
      writable: true,
      value: vi.fn().mockImplementation(() => ({
        matches: false,
        media: "",
        onchange: null,
        addListener: vi.fn(),
        removeListener: vi.fn(),
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  });

  afterEach(cleanup);

  it("assigns every calendar role its own distinct CSS colour token", () => {
    const tokens = ALL_ROLES.map((role) => CALENDAR_ROLE_META[role].color);
    expect(new Set(tokens).size).toBe(ALL_ROLES.length);
    for (const role of ALL_ROLES) {
      expect(CALENDAR_ROLE_META[role].color).toBe(`var(--calendar-role-${role})`);
    }
  });

  it("defines distinct dark and light hex colours in globals.css matching mobile FoxColors", () => {
    const css = readFileSync(
      join(process.cwd(), "src", "app", "globals.css"),
      "utf8",
    );

    for (const role of ALL_ROLES) {
      const darkDef = `--calendar-role-${role}: ${EXPECTED_DARK_HEX[role]};`;
      const lightDef = `--calendar-role-${role}: ${EXPECTED_LIGHT_HEX[role]};`;
      expect(css).toContain(darkDef);
      expect(css).toContain(lightDef);
    }

    expect(new Set(Object.values(EXPECTED_DARK_HEX)).size).toBe(
      ALL_ROLES.length,
    );
    expect(new Set(Object.values(EXPECTED_LIGHT_HEX)).size).toBe(
      ALL_ROLES.length,
    );
  });

  it("renders matching colours on the legend pills and calendar entries for all five roles", () => {
    const bookings: CalendarBooking[] = [
      makeBooking("b-guest", "guest", "Rooftop Jazz"),
      makeBooking("b-host", "host", "Founder Mixer"),
      makeBooking("b-org", "organizer", "Charity Gala"),
      makeBooking("b-venue", "venue", "Villa Wedding"),
      makeBooking("b-sup", "supplier", "Sound Setup"),
    ];

    mockUseCalendarBookings.mockReturnValue({
      bookings,
      isLoading: false,
      error: null,
    });

    render(<CalendarView />);

    for (const role of ALL_ROLES) {
      const meta = CALENDAR_ROLE_META[role];
      const legendBtn = screen.getByRole("button", { name: meta.label });
      expect(legendBtn).toHaveAttribute("aria-pressed", "true");
      expect(legendBtn.style.color).toBe(meta.color);
      const dot = legendBtn.querySelector("span");
      expect(dot).not.toBeNull();
      expect(dot?.style.backgroundColor).toBe(meta.color);
    }

    // Agenda view shows every booking with its role's colour indicator; switch to agenda to inspect all 5 clearly.
    fireEvent.click(screen.getByRole("tab", { name: "agenda" }));

    for (const b of bookings) {
      const entryBtn = screen.getByRole("button", {
        name: new RegExp(b.title),
      });
      const expectedColor = CALENDAR_ROLE_META[b.role!].color;
      const roleDot = entryBtn.querySelector("span.rounded-full");
      expect(roleDot?.getAttribute("style")).toContain(expectedColor);
    }

    // Toggling the Venue legend hides only the venue entry.
    fireEvent.click(screen.getByRole("button", { name: "At my venues" }));
    expect(
      screen.getByRole("button", { name: "At my venues" }),
    ).toHaveAttribute("aria-pressed", "false");
    expect(screen.queryByText("Villa Wedding")).not.toBeInTheDocument();
    expect(screen.getByText("Charity Gala")).toBeInTheDocument();
    expect(screen.getByText("Sound Setup")).toBeInTheDocument();
  });

  it("opens a day from its own button", () => {
    mockUseCalendarBookings.mockReturnValue({
      bookings: [makeBooking("b-guest", "guest", "Rooftop Jazz")],
      isLoading: false,
      error: null,
    });
    render(<CalendarView />);
    fireEvent.click(screen.getByRole("tab", { name: "month" }));

    const today = new Intl.DateTimeFormat(undefined, {
      dateStyle: "full",
    }).format(new Date());
    fireEvent.click(screen.getByRole("button", { name: today }));
    expect(screen.getByRole("tab", { name: "day" })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });
});
