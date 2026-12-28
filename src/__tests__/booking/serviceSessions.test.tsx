import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { cleanup, render, screen } from "@testing-library/react";

/**
 * app#634: a service booked on several days books each day as its own
 * session (api#857), and the pages that show the booking list them.
 */

const api = vi.hoisted(() => ({ get: vi.fn(), post: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));

import {
  sessionsFor,
  sessionsProblem,
} from "@/features/booking/lib/serviceSessions";
import { ServiceSessionsList } from "@/features/booking/components/ServiceSessionsList";
import {
  bookService,
  previewServiceBookingPrice,
} from "@/features/booking/api/bookings";

// Where the bookings are made; the API stores the same moments in UTC.
const tz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Asia/Manila";
});
afterAll(() => {
  process.env.TZ = tz;
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("sessionsFor", () => {
  it("makes one session a day, from the call time for the hours, in order", () => {
    expect(sessionsFor(["2027-01-18", "2027-01-16"], "18:00", 3)).toEqual([
      {
        startAt: "2027-01-16T10:00:00.000Z",
        endAt: "2027-01-16T13:00:00.000Z",
      },
      {
        startAt: "2027-01-18T10:00:00.000Z",
        endAt: "2027-01-18T13:00:00.000Z",
      },
    ]);
  });

  it("is empty with no day chosen", () => {
    expect(sessionsFor([], "18:00", 3)).toEqual([]);
  });
});

describe("sessionsProblem", () => {
  it("accepts sessions apart, and a day's session that ends at the next call time", () => {
    expect(
      sessionsProblem(sessionsFor(["2027-01-16", "2027-01-18"], "18:00", 3)),
    ).toBeNull();
    expect(
      sessionsProblem(sessionsFor(["2027-01-16", "2027-01-17"], "18:00", 24)),
    ).toBeNull();
  });

  it("refuses sessions that run into each other", () => {
    expect(
      sessionsProblem(sessionsFor(["2027-01-16", "2027-01-17"], "18:00", 25)),
    ).toMatch(/overlap/);
  });

  it("refuses more than 14 sessions", () => {
    const days = Array.from(
      { length: 15 },
      (_, i) => `2027-02-${String(i + 1).padStart(2, "0")}`,
    );
    expect(sessionsProblem(sessionsFor(days, "18:00", 2))).toMatch(/up to 14/);
  });
});

describe("ServiceSessionsList", () => {
  const two = sessionsFor(["2027-01-16", "2027-01-18"], "18:00", 3);

  it("lists each session", () => {
    render(<ServiceSessionsList sessions={two} />);
    expect(screen.getByText("2 sessions")).toBeTruthy();
    const items = screen.getAllByRole("listitem");
    expect(items).toHaveLength(2);
    // Intl formats in the machine's own zone, which the TZ change above
    // doesn't reach, so read each day the way the list does.
    const dayOf = (iso: string) =>
      new Date(iso).toLocaleDateString(undefined, {
        month: "short",
        day: "numeric",
      });
    expect(items[0].textContent).toContain(dayOf(two[0].startAt));
    expect(items[1].textContent).toContain(dayOf(two[1].startAt));
    expect(dayOf(two[0].startAt)).not.toBe(dayOf(two[1].startAt));
  });

  it("shows nothing for one session or none", () => {
    const { container } = render(
      <>
        <ServiceSessionsList sessions={two.slice(0, 1)} />
        <ServiceSessionsList sessions={null} />
      </>,
    );
    expect(container.textContent).toBe("");
  });
});

describe("the API calls", () => {
  const two = sessionsFor(["2027-01-16", "2027-01-18"], "18:00", 3);

  it("sends sessions to the price preview as JSON, and one stretch as before", async () => {
    api.get.mockResolvedValue({ data: { data: {} } });
    await previewServiceBookingPrice({ serviceId: "s1", sessions: two });
    expect(api.get).toHaveBeenLastCalledWith(
      "/service/bookings/price-preview",
      { params: { serviceId: "s1", sessions: JSON.stringify(two) } },
    );
    await previewServiceBookingPrice({
      serviceId: "s1",
      scheduledDate: two[0].startAt,
      endDate: two[0].endAt,
    });
    expect(api.get).toHaveBeenLastCalledWith(
      "/service/bookings/price-preview",
      {
        params: {
          serviceId: "s1",
          scheduledDate: two[0].startAt,
          endDate: two[0].endAt,
        },
      },
    );
  });

  it("books the sessions", async () => {
    api.post.mockResolvedValue({ data: { data: { id: "b1" } } });
    await bookService({
      serviceId: "s1",
      sessions: two,
      location: "Manila",
      quotedTotal: 100,
    });
    expect(api.post).toHaveBeenCalledWith("/service/bookings", {
      serviceId: "s1",
      sessions: two,
      location: "Manila",
      quotedTotal: 100,
    });
  });
});
