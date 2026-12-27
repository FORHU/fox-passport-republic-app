import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const h = vi.hoisted(() => ({
  setLocked: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("@/features/booking/api/bookings", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  setGuestListLocked: h.setLocked,
}));
vi.mock("sonner", () => ({ toast: { error: h.toastError } }));

import { GuestListLockButton } from "../GuestListLockButton";
import { useUnsavedGuestsStore } from "@/features/booking/store/useUnsavedGuestsStore";

/** Closing and reopening a guest list (mobile#563). */

function setup(locked = false) {
  const client = new QueryClient({
    defaultOptions: { mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <GuestListLockButton bookingId="b1" locked={locked} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

beforeEach(() => {
  h.setLocked.mockReset().mockResolvedValue(undefined);
  h.toastError.mockReset();
  useUnsavedGuestsStore.setState({ entries: {} });
});

describe("GuestListLockButton", () => {
  it("closes the list once the citizen confirms what it does", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Close the list" }));
    expect(
      screen.getByText(/will see the names on it, but not their emails/i),
    ).toBeInTheDocument();
    const dialog = screen.getByRole("dialog");
    await user.click(
      Array.from(dialog.querySelectorAll("button")).find(
        (b) => b.textContent === "Close the list",
      )!,
    );
    await waitFor(() => expect(h.setLocked).toHaveBeenCalledWith("b1", true));
  });

  it("does nothing when the citizen cancels", async () => {
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Close the list" }));
    await user.click(screen.getByRole("button", { name: "Cancel" }));
    expect(h.setLocked).not.toHaveBeenCalled();
  });

  it("reopens a closed list", async () => {
    const user = setup(true);
    await user.click(screen.getByRole("button", { name: "Reopen the list" }));
    const dialog = screen.getByRole("dialog");
    await user.click(
      Array.from(dialog.querySelectorAll("button")).find(
        (b) => b.textContent === "Reopen the list",
      )!,
    );
    await waitFor(() => expect(h.setLocked).toHaveBeenCalledWith("b1", false));
  });

  it("waits until every guest is saved before closing", () => {
    useUnsavedGuestsStore.setState({
      entries: {
        b1: {
          guests: [{ firstName: "Ana", lastName: "Cruz" }],
          saving: false,
          message: "",
        },
      },
    });
    setup();
    expect(
      screen.getByRole("button", { name: "Close the list" }),
    ).toBeDisabled();
    expect(
      screen.getByText("Save all your guests before you close the list."),
    ).toBeInTheDocument();
  });

  it("says so when the API refuses", async () => {
    h.setLocked.mockRejectedValue(new Error("nope"));
    const user = setup();
    await user.click(screen.getByRole("button", { name: "Close the list" }));
    const dialog = screen.getByRole("dialog");
    await user.click(
      Array.from(dialog.querySelectorAll("button")).find(
        (b) => b.textContent === "Close the list",
      )!,
    );
    await waitFor(() => expect(h.toastError).toHaveBeenCalled());
  });
});
