import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import RequestBookingEditModal from "../RequestBookingEditModal";

const { create } = vi.hoisted(() => ({ create: vi.fn() }));
vi.mock("@/features/booking/api/bookings", () => ({
  createBookingEditRequest: create,
}));

const tz = process.env.TZ;
beforeAll(() => {
  process.env.TZ = "Asia/Manila";
});
afterAll(() => {
  process.env.TZ = tz;
});
beforeEach(() => {
  create.mockReset().mockResolvedValue({ id: "request-1" });
});

type Props = React.ComponentProps<typeof RequestBookingEditModal>;

/** Jan 10 to 11 in Manila, as a venue or gear booking is stored. */
const venue: Partial<Props> = {
  bookingType: "booking",
  currentStartDate: "2027-01-09T16:00:00.000Z",
  currentEndDate: "2027-01-11T15:59:59.000Z",
};
/** Jan 10, 15:00 to 18:00 in Manila. */
const service: Partial<Props> = {
  bookingType: "service",
  currentStartDate: "2027-01-10T07:00:00.000Z",
  currentEndDate: "2027-01-10T10:00:00.000Z",
};

const open = (props: Partial<Props>) =>
  render(
    <RequestBookingEditModal
      bookingType="booking"
      bookingId="b1"
      currentQuantityOrGuestCount={2}
      currentStartDate=""
      currentEndDate={null}
      onClose={vi.fn()}
      onSubmitted={vi.fn()}
      {...props}
    />,
  );
const pick = (label: string, value: string) =>
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
const send = () =>
  fireEvent.click(screen.getByRole("button", { name: "Send Request" }));
const sent = async () => {
  await waitFor(() => expect(create).toHaveBeenCalledTimes(1));
  return create.mock.calls[0][0];
};

describe("the dates of a change request (app#618)", () => {
  it.each(["booking", "asset"] as const)(
    "opens a %s on its own days and keeps its times on the new ones",
    async (bookingType) => {
      open({ ...venue, bookingType });
      expect(screen.getByLabelText("Start Date")).toHaveValue("2027-01-10");
      expect(screen.getByLabelText("End Date")).toHaveValue("2027-01-11");

      pick("Start Date", "2027-01-20");
      pick("End Date", "2027-01-21");
      send();
      expect(await sent()).toMatchObject({
        proposedStartDate: "2027-01-19T16:00:00.000Z",
        proposedEndDate: "2027-01-21T15:59:59.000Z",
      });
    },
  );

  it("sends only the date that changed", async () => {
    open(venue);
    pick("End Date", "2027-01-12");
    send();
    expect(await sent()).toMatchObject({
      proposedStartDate: undefined,
      proposedEndDate: "2027-01-12T15:59:59.000Z",
    });
  });

  it("moves a service with its hours", async () => {
    open(service);
    expect(screen.getByLabelText("Date")).toHaveValue("2027-01-10");
    pick("Date", "2027-01-08");
    send();
    expect(await sent()).toMatchObject({
      proposedStartDate: "2027-01-08T07:00:00.000Z",
      proposedEndDate: "2027-01-08T10:00:00.000Z",
    });
  });

  it("sends no end for a service that has none", async () => {
    open({ ...service, currentEndDate: null });
    pick("Date", "2027-01-12");
    send();
    expect((await sent()).proposedEndDate).toBeUndefined();
  });

  it("asks for a date when one was cleared", () => {
    open(venue);
    pick("End Date", "");
    send();
    expect(screen.getByText("Choose a date.")).toBeInTheDocument();
    expect(create).not.toHaveBeenCalled();
  });
});
