import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { changedDates, onDay, toDateInput } from "../changeDates";

const tz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Asia/Manila";
});
afterAll(() => {
  process.env.TZ = tz;
});

/** Jan 10 to Jan 11 at a Manila venue, as the booking pages store it. */
const hall = {
  start: "2027-01-09T16:00:00.000Z", // Jan 10, 00:00
  end: "2027-01-11T15:59:59.000Z", // Jan 11, 23:59:59
};

describe("the dates of a change request (app#618)", () => {
  it("opens with the days that were booked", () => {
    expect(toDateInput(hall.start)).toBe("2027-01-10");
    expect(toDateInput(hall.end)).toBe("2027-01-11");
  });

  it("keeps the time of day on the new date", () => {
    expect(onDay("2027-01-31", hall.start)).toBe("2027-01-30T16:00:00.000Z");
  });

  it("sends nothing when no date moved", () => {
    expect(changedDates(hall, "2027-01-10", "2027-01-11")).toEqual({});
  });

  it("sends only the end for an added day", () => {
    expect(changedDates(hall, "2027-01-10", "2027-01-12")).toEqual({
      proposedEndDate: "2027-01-12T15:59:59.000Z",
    });
  });

  it("moves a service's end with its start", () => {
    const service = {
      start: "2027-01-10T06:00:00.000Z",
      end: "2027-01-10T09:00:00.000Z",
    };
    expect(changedDates(service, "2027-01-08", null)).toEqual({
      proposedStartDate: "2027-01-08T06:00:00.000Z",
      proposedEndDate: "2027-01-08T09:00:00.000Z",
    });
  });

  it("sends no end for a service booked for one moment", () => {
    expect(
      changedDates({ start: hall.start, end: null }, "2027-01-12", null),
    ).toEqual({ proposedStartDate: "2027-01-11T16:00:00.000Z" });
  });
});
