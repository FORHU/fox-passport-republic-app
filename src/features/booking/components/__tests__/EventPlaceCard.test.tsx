import "@testing-library/jest-dom";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { EventPlaceCard, type EventPlace } from "../EventPlaceCard";

/** app#605: the private Place on a booking (api#840). */

const open: EventPlace = {
  type: "place",
  id: "p1",
  name: "Our garden",
  city: "Makati",
  state: "Metro Manila",
  country: "Philippines",
};
const full: EventPlace = {
  ...open,
  addressLine: "12 Sample Street",
  lat: 14.5547,
  lng: 121.0244,
  notes: "Gate code 99",
};

describe("EventPlaceCard", () => {
  it("shows the address, notes and map pin the API sent", () => {
    render(<EventPlaceCard place={full} status="confirmed" />);
    expect(screen.getByText("12 Sample Street")).toBeInTheDocument();
    expect(screen.getByText("Gate code 99")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open in Maps" })).toHaveAttribute(
      "href",
      expect.stringContaining(encodeURIComponent("14.5547,121.0244")),
    );
  });

  it("stays out of the invoice's print and PDF (D5)", () => {
    render(<EventPlaceCard place={full} status="confirmed" />);
    expect(screen.getByRole("region", { name: "Where it is" })).toHaveClass(
      "print:hidden",
    );
  });

  it("shows only the name and city when the private keys are missing", () => {
    render(<EventPlaceCard place={open} status="completed" />);
    expect(screen.getByText("Our garden")).toBeInTheDocument();
    expect(screen.getByText("Makati, Metro Manila")).toBeInTheDocument();
    expect(screen.queryByRole("link")).toBeNull();
  });

  it("says when it will show, while the booking is pending", () => {
    render(<EventPlaceCard place={open} status="pending" />);
    expect(screen.getByText(/once the booking is confirmed/i)).toBeVisible();
  });

  it("shows nothing at a Venue, or with the API deployed today", () => {
    for (const place of [null, undefined]) {
      const { container } = render(
        <EventPlaceCard place={place} status="confirmed" />,
      );
      expect(container).toBeEmptyDOMElement();
    }
  });

  it.each([
    ["completed", undefined, /this event is over/i],
    ["confirmed", "2020-01-01T00:00:00.000Z", /this event is over/i],
    ["cancelled", undefined, /was cancelled/i],
    ["confirmed", undefined, /exact address is private/i],
  ])("says why a %s booking has no address", (status, endAt, why) => {
    render(<EventPlaceCard place={open} status={status} endAt={endAt} />);
    expect(screen.getByText(why)).toBeVisible();
    expect(screen.queryByRole("link")).toBeNull();
  });
});
