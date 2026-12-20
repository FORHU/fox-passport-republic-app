// @vitest-environment node
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dayKey, lastDayOf, moveByDays } from "@/shared/lib/bookingDates";
import {
  bookingDays,
  dateRange,
} from "@/features/booking/components/bookings/statusInk";
import { toMonthItems } from "@/shared/hooks/useCalendarBookings";

// Where the bookings are made; the API stores the same moments in UTC.
const tz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Asia/Manila";
});
afterAll(() => {
  process.env.TZ = tz;
});

/** Jan 10 18:00 until midnight after Jan 11, as a package is booked. */
const twoDays = {
  startAt: "2027-01-10T10:00:00.000Z",
  endAt: "2027-01-11T16:00:00.000Z",
};
const oneEvening = { ...twoDays, endAt: "2027-01-10T16:00:00.000Z" };

describe("lastDayOf (app#618)", () => {
  const last = (b: { startAt: string; endAt: string }) =>
    dayKey(lastDayOf(b.startAt, b.endAt));

  it("is the day before a midnight end", () => {
    expect(last(twoDays)).toBe("2027-01-11");
    expect(last(oneEvening)).toBe("2027-01-10");
  });

  it("is the end's own date at any other time", () => {
    // 02:00 the next morning, then a venue's 23:59:59.
    expect(last({ ...twoDays, endAt: "2027-01-10T18:00:00.000Z" })).toBe(
      "2027-01-11",
    );
    expect(last({ ...twoDays, endAt: "2027-01-11T15:59:59.000Z" })).toBe(
      "2027-01-11",
    );
  });

  it("is the start's day with no end, or one that isn't after it", () => {
    const midnight = "2027-01-09T16:00:00.000Z";
    expect(dayKey(lastDayOf(midnight, null))).toBe("2027-01-10");
    expect(dayKey(lastDayOf(midnight, midnight))).toBe("2027-01-10");
  });
});

describe("where the days are shown", () => {
  it("lists and marks only the days booked", () => {
    expect(bookingDays(twoDays)).toEqual(["2027-01-10", "2027-01-11"]);
    expect(bookingDays(oneEvening)).toEqual(["2027-01-10"]);
    expect(dateRange(twoDays)).toMatch(/10.*–.*11/);
    expect(dateRange(oneEvening)).not.toMatch(/–|11/);
  });

  it("draws the month's bars over the same days", () => {
    const item = (b: typeof twoDays) =>
      toMonthItems(
        [
          {
            id: "b",
            title: "b",
            type: "event",
            startDate: new Date(b.startAt),
            endDate: new Date(b.endAt),
          } as never,
        ],
        2027,
        0,
      );
    expect(item(twoDays)).toMatchObject([{ startDay: 10, endDay: 11 }]);
    expect(item(oneEvening)).toMatchObject([{ startDay: 10, endDay: 10 }]);
    // Ends at midnight into January: nothing of it is in January.
    expect(
      item({
        startAt: "2026-12-31T10:00:00.000Z",
        endAt: "2026-12-31T16:00:00.000Z",
      }),
    ).toEqual([]);
  });
});

describe("moveByDays", () => {
  it("keeps the time of day, over a month's end and backwards", () => {
    expect(
      moveByDays(twoDays.startAt, "2027-01-10", "2027-02-01").toISOString(),
    ).toBe("2027-02-01T10:00:00.000Z");
    expect(
      moveByDays(twoDays.startAt, "2027-01-10", "2027-01-08").toISOString(),
    ).toBe("2027-01-08T10:00:00.000Z");
  });
});
