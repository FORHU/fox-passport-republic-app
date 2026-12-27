import "@testing-library/jest-dom";
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { HostGuestList } from "../HostGuestList";

/** The guest list as the event's host sees it (mobile#563). */

const ana = {
  id: "g1",
  firstName: "Ana",
  lastName: "Cruz",
  inviteStatus: "accepted" as const,
  checkedIn: false,
};
const ben = {
  id: "g2",
  firstName: "Ben",
  lastName: "Lim",
  inviteStatus: "pending" as const,
  checkedIn: true,
};

describe("HostGuestList", () => {
  it("shows the names on a closed list, read-only", () => {
    render(<HostGuestList guests={[ana, ben]} count={2} capacity={3} locked />);
    expect(screen.getByText("2 of 3 guests")).toBeInTheDocument();
    expect(screen.getByText("Ana Cruz")).toBeInTheDocument();
    expect(screen.getByText("Coming")).toBeInTheDocument();
    expect(screen.getByText("Checked in")).toBeInTheDocument();
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("tells the host an open list has nothing to show yet", () => {
    render(<HostGuestList guests={[]} count={2} capacity={3} locked={false} />);
    expect(screen.getByText(/still open/i)).toBeInTheDocument();
    expect(screen.getByText("2 of 3 guests")).toBeInTheDocument();
  });

  it("says so when a closed list is empty", () => {
    render(<HostGuestList guests={[]} count={0} capacity={3} locked />);
    expect(screen.getByText("No guests added yet.")).toBeInTheDocument();
  });

  it("never shows an email, even one the API sent", () => {
    render(
      <HostGuestList
        guests={[{ ...ana, email: "ana@x.io" }]}
        count={1}
        capacity={3}
        locked
      />,
    );
    expect(screen.queryByText("ana@x.io")).not.toBeInTheDocument();
  });
});

describe("HostGuestList at the door", () => {
  it("shows each guest's answer and, apart from it, check-in", () => {
    render(
      <HostGuestList guests={[ana, ben]} count={2} capacity={3} locked door />,
    );
    expect(screen.getByText("Coming")).toBeInTheDocument();
    expect(screen.getByText("No answer")).toBeInTheDocument();
    expect(screen.getByText("Not checked in")).toBeInTheDocument();
    expect(screen.getByText("Checked in")).toBeInTheDocument();
    // Checked in with their own code, never by tapping a name.
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
  });

  it("says there is nothing to show yet on an open list", () => {
    render(
      <HostGuestList guests={[]} count={2} capacity={3} locked={false} door />,
    );
    expect(screen.getByText(/nothing to show yet/i)).toBeInTheDocument();
  });

  it("never shows an email or phone number", () => {
    render(
      <HostGuestList
        guests={[
          { ...ana, email: "ana@x.io", phone: "+639171234567" } as never,
        ]}
        count={1}
        capacity={3}
        locked
        door
      />,
    );
    expect(screen.queryByText(/ana@x\.io/)).not.toBeInTheDocument();
    expect(screen.queryByText(/639171234567/)).not.toBeInTheDocument();
  });
});

describe("HostGuestList shows what the API returned", () => {
  it("rows it sent for an open list, under the still-open note", () => {
    render(
      <HostGuestList guests={[ana]} count={1} capacity={3} locked={false} />,
    );
    expect(screen.getByText(/still open/i)).toBeInTheDocument();
    expect(screen.getByText("Ana Cruz")).toBeInTheDocument();
  });
});
