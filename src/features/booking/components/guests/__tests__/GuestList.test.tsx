import type { BookingGuest } from "@/features/booking/types/booking.types";
import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GuestList, invitationState } from "../GuestList";

/** Web parity with mobile#559: who sees the controls, and the add form. */

const ana = { id: "g1", firstName: "Ana", lastName: "Cruz", email: "ana@x.io" };

function setup(props: Partial<React.ComponentProps<typeof GuestList>> = {}) {
  const onAdd = vi.fn().mockResolvedValue(null);
  const onRemove = vi.fn();
  render(
    <GuestList
      guests={[ana]}
      capacity={3}
      canEdit
      onAdd={onAdd}
      onRemove={onRemove}
      {...props}
    />,
  );
  return { onAdd, onRemove, user: userEvent.setup() };
}

describe("GuestList", () => {
  it("lets the citizen who booked add and remove", async () => {
    const { onRemove, user } = setup();
    expect(screen.getByText("1 of 3 guests")).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Remove Ana Cruz" }));
    expect(onRemove).toHaveBeenCalledWith(0);
    expect(
      screen.getByRole("button", { name: /add guest/i }),
    ).toBeInTheDocument();
  });

  it("shows no controls to anyone else, or on a locked list", () => {
    setup({ canEdit: false, locked: true });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/guest list is closed/i)).toBeInTheDocument();
  });

  it("offers no add once the list is full", () => {
    setup({ capacity: 1 });
    expect(
      screen.queryByRole("button", { name: /add guest/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByText(/the list is full/i)).toBeInTheDocument();
  });

  it("needs both names and refuses an email already on the list", async () => {
    const { onAdd, user } = setup();
    await user.click(screen.getByRole("button", { name: /add guest/i }));
    await user.click(screen.getByRole("button", { name: "Add guest" }));
    expect(screen.getByText("Enter a first name.")).toBeInTheDocument();
    expect(screen.getByText("Enter a last name.")).toBeInTheDocument();

    await user.type(screen.getByLabelText(/first name/i), "Ben");
    await user.type(screen.getByLabelText(/last name/i), "Lim");
    await user.type(screen.getByLabelText(/email/i), "ANA@x.io");
    await user.click(screen.getByRole("button", { name: "Add guest" }));
    expect(
      screen.getByText("This email is already on the list."),
    ).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("keeps what was typed when the save fails", async () => {
    const { onAdd, user } = setup();
    onAdd.mockResolvedValueOnce("Guest list is locked");
    await user.click(screen.getByRole("button", { name: /add guest/i }));
    await user.type(screen.getByLabelText(/first name/i), "Ben");
    await user.type(screen.getByLabelText(/last name/i), "Lim");
    await user.click(screen.getByRole("button", { name: "Add guest" }));

    expect(onAdd).toHaveBeenCalledWith({
      firstName: "Ben",
      lastName: "Lim",
      email: "",
    });
    expect(await screen.findByText("Guest list is locked")).toBeInTheDocument();
    expect(screen.getByLabelText(/first name/i)).toHaveValue("Ben");
  });

  it("clears the form for the next guest with Add and add another", async () => {
    const { onAdd, user } = setup();
    await user.click(screen.getByRole("button", { name: /add guest/i }));
    await user.type(screen.getByLabelText(/first name/i), "Ben");
    await user.type(screen.getByLabelText(/last name/i), "Lim");
    await user.click(
      screen.getByRole("button", { name: "Add and add another" }),
    );
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/first name/i)).toHaveValue("");
  });
});

/** app#456: the citizen who booked sees each guest's answer, and resends. */
describe("GuestList invitations", () => {
  const guests = [
    {
      id: "a",
      firstName: "Ana",
      lastName: "Going",
      inviteStatus: "accepted" as const,
      invitedAt: "2026-12-04",
    },
    {
      id: "b",
      firstName: "Ben",
      lastName: "No",
      inviteStatus: "declined" as const,
      invitedAt: "2026-12-04",
    },
    {
      id: "c",
      firstName: "Cy",
      lastName: "Waiting",
      inviteStatus: "pending" as const,
      invitedAt: "2026-12-04",
    },
    {
      id: "d",
      firstName: "Di",
      lastName: "Later",
      inviteStatus: "pending" as const,
      invitedAt: null,
    },
  ];

  it("shows each answer, and Resend only for invited guests who haven't said yes", async () => {
    const onResend = vi.fn();
    render(
      <GuestList
        guests={guests}
        capacity={4}
        canEdit={false}
        locked
        onAdd={vi.fn()}
        onRemove={vi.fn()}
        invitations={{ onResend, isResending: () => false }}
      />,
    );
    expect(screen.getByText("Going")).toBeInTheDocument();
    expect(screen.getByText("Can't make it")).toBeInTheDocument();
    expect(screen.getByText("No answer yet")).toBeInTheDocument();
    expect(screen.getByText("Not invited yet")).toBeInTheDocument();

    expect(
      screen.queryByRole("button", { name: /new invitation link.*ana/i }),
    ).toBeNull();
    expect(
      screen.queryByRole("button", { name: /new invitation link.*di/i }),
    ).toBeNull();
    await userEvent.click(
      screen.getByRole("button", {
        name: /send cy waiting a new invitation link/i,
      }),
    );
    expect(onResend).toHaveBeenCalledWith(guests[2]);
  });

  it("shows no answers while the list is still open", () => {
    render(
      <GuestList
        guests={guests}
        capacity={4}
        canEdit
        onAdd={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    expect(screen.queryByText("No answer yet")).toBeNull();
  });
});

describe("a yes without an account (api#651)", () => {
  const guest = { firstName: "A", lastName: "B", inviteStatus: "accepted" };

  it("says they haven't signed up", () => {
    expect(
      invitationState({ ...guest, userId: null } as BookingGuest).label,
    ).toBe("Said yes, not signed up");
  });

  it("is Going once they have an account", () => {
    expect(
      invitationState({ ...guest, userId: "u2" } as BookingGuest).label,
    ).toBe("Going");
  });
});
