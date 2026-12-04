import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";

import { SupplierDeclineDialog } from "../SupplierDeclineDialog";

/** api#476: a Supplier says why it can't host, and a venue can block the day. */

type Props = ComponentProps<typeof SupplierDeclineDialog>;

function renderDialog(over: Partial<Props> = {}) {
  const onSubmit = vi.fn<Props["onSubmit"]>().mockResolvedValue(undefined);
  const onOpenChange = vi.fn();
  render(
    <SupplierDeclineDialog
      open
      onOpenChange={onOpenChange}
      name="Grand Hall"
      kind="venue"
      eventName="Garden wedding"
      eventDate="2026-12-05T10:00:00Z"
      canBlockDay
      onSubmit={onSubmit}
      {...over}
    />,
  );
  return { onSubmit, onOpenChange };
}

const decline = () =>
  userEvent.click(screen.getByRole("button", { name: "Decline" }));

describe("SupplierDeclineDialog", () => {
  it("asks why the venue can't host, with the event and its date", () => {
    renderDialog();
    expect(
      screen.getByRole("dialog", { name: "Why can't Grand Hall host this?" }),
    ).toBeInTheDocument();
    expect(screen.getByText(/Garden wedding · .*2026/)).toBeInTheDocument();
    for (const label of [
      "Already booked that day",
      "Closed that day",
      "Doesn't suit this event",
      "Something else",
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }
  });

  it("says 'not available' instead of 'closed' for gear and services", () => {
    renderDialog({ kind: "asset", canBlockDay: false });
    expect(screen.getByLabelText("Not available that day")).toBeInTheDocument();
    expect(screen.queryByLabelText("Closed that day")).toBeNull();
  });

  it("needs a reason before it declines", async () => {
    const { onSubmit } = renderDialog();
    await decline();
    expect(screen.getByRole("alert")).toHaveTextContent("Pick a reason.");
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("needs a note for Something else, and caps it at 300 characters", async () => {
    const { onSubmit } = renderDialog();
    await userEvent.click(screen.getByLabelText("Something else"));
    const note = screen.getByLabelText(/Note \(required\)/);
    expect(note).toHaveAttribute("maxLength", "300");

    await userEvent.type(note, "   ");
    await decline();
    expect(screen.getByText("Add a note for Something else.")).toBeInTheDocument();
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.type(note, " A family emergency ");
    await decline();
    await waitFor(() =>
      expect(onSubmit).toHaveBeenCalledWith({
        reason: "other",
        note: "A family emergency",
        blockDay: false,
      }),
    );
  });

  it("ticks 'block the day' for Already booked and Closed, not the others", async () => {
    renderDialog();
    const box = () => screen.getByLabelText(/Also block .* on my calendar/);
    expect(box()).not.toBeChecked();

    await userEvent.click(screen.getByLabelText("Already booked that day"));
    expect(box()).toBeChecked();
    await userEvent.click(screen.getByLabelText("Doesn't suit this event"));
    expect(box()).not.toBeChecked();
    await userEvent.click(screen.getByLabelText("Closed that day"));
    expect(box()).toBeChecked();

    // Once the venue chooses, its choice stays.
    await userEvent.click(box());
    await userEvent.click(screen.getByLabelText("Already booked that day"));
    expect(box()).not.toBeChecked();
  });

  it("offers no day to block without a date or for a non-venue", () => {
    renderDialog({ eventDate: null });
    expect(screen.queryByLabelText(/Also block/)).toBeNull();
  });

  it("closes when the decline is saved, and stays open when it fails", async () => {
    const { onSubmit, onOpenChange } = renderDialog();
    onSubmit.mockRejectedValueOnce(new Error("409"));
    await userEvent.click(screen.getByLabelText("Closed that day"));

    await decline();
    await waitFor(() => expect(onSubmit).toHaveBeenCalledTimes(1));
    expect(onOpenChange).not.toHaveBeenCalledWith(false);

    await decline();
    await waitFor(() => expect(onOpenChange).toHaveBeenCalledWith(false));
    expect(onSubmit).toHaveBeenLastCalledWith({
      reason: "closed",
      note: "",
      blockDay: true,
    });
  });
});
