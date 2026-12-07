import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { GuestList } from "../GuestList";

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
    expect(screen.getByRole("button", { name: /add guest/i })).toBeInTheDocument();
  });

  it("shows no controls to anyone else, or on a locked list", () => {
    setup({ canEdit: false, locked: true });
    expect(screen.queryByRole("button")).not.toBeInTheDocument();
    expect(screen.getByText(/guest list is closed/i)).toBeInTheDocument();
  });

  it("offers no add once the list is full", () => {
    setup({ capacity: 1 });
    expect(screen.queryByRole("button", { name: /add guest/i })).not.toBeInTheDocument();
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
    expect(screen.getByText("This email is already on the list.")).toBeInTheDocument();
    expect(onAdd).not.toHaveBeenCalled();
  });

  it("keeps what was typed when the save fails", async () => {
    const { onAdd, user } = setup();
    onAdd.mockResolvedValueOnce("Guest list is locked");
    await user.click(screen.getByRole("button", { name: /add guest/i }));
    await user.type(screen.getByLabelText(/first name/i), "Ben");
    await user.type(screen.getByLabelText(/last name/i), "Lim");
    await user.click(screen.getByRole("button", { name: "Add guest" }));

    expect(onAdd).toHaveBeenCalledWith({ firstName: "Ben", lastName: "Lim", email: "" });
    expect(await screen.findByText("Guest list is locked")).toBeInTheDocument();
    expect(screen.getByLabelText(/first name/i)).toHaveValue("Ben");
  });

  it("clears the form for the next guest with Add and add another", async () => {
    const { onAdd, user } = setup();
    await user.click(screen.getByRole("button", { name: /add guest/i }));
    await user.type(screen.getByLabelText(/first name/i), "Ben");
    await user.type(screen.getByLabelText(/last name/i), "Lim");
    await user.click(screen.getByRole("button", { name: "Add and add another" }));
    expect(onAdd).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText(/first name/i)).toHaveValue("");
  });
});
