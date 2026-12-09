import "@testing-library/jest-dom";
import * as React from "react";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { WhoCanCome } from "../WhoCanCome";
import {
  PRIVATE,
  type EventVisibility,
} from "@/features/booking/lib/visibility";

/** Web parity with mobile#561: private by default, public with what people see. */

function Harness({
  initial = PRIVATE,
  room,
  listed = 0,
  onChange,
}: {
  initial?: EventVisibility;
  room: number;
  listed?: number;
  onChange?: (v: EventVisibility) => void;
}) {
  const [value, setValue] = React.useState(initial);
  return (
    <WhoCanCome
      value={value}
      room={room}
      listed={listed}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    />
  );
}

describe("WhoCanCome", () => {
  it("starts private, with nothing to fill in", () => {
    render(<Harness room={4} />);
    expect(screen.getByRole("radio", { name: /private/i })).toHaveAttribute(
      "aria-checked",
      "true",
    );
    expect(screen.queryByLabelText("Event name")).not.toBeInTheDocument();
  });

  it("asks for a name, a description and open spots when public", async () => {
    const onChange = vi.fn();
    const user = userEvent.setup();
    render(<Harness room={3} listed={2} onChange={onChange} />);
    await user.click(screen.getByRole("radio", { name: /public/i }));
    expect(screen.getByLabelText("Event name")).toBeInTheDocument();
    expect(screen.getByLabelText("What is it about?")).toBeInTheDocument();
    // Every free place, the first time.
    expect(screen.getByLabelText("3 open spots")).toBeInTheDocument();
    expect(
      screen.getByText("Up to 3. Your 2 listed guests keep theirs."),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: "More open spots" }),
    ).toBeDisabled();
    await user.click(screen.getByRole("button", { name: "Fewer open spots" }));
    expect(screen.getByLabelText("2 open spots")).toBeInTheDocument();
    await user.type(screen.getByLabelText("Event name"), "Party");
    expect(onChange).toHaveBeenLastCalledWith(
      expect.objectContaining({ isPublic: true, name: "Party", openSpots: 2 }),
    );
  });

  it("warns when the open spots no longer fit", () => {
    render(
      <Harness
        room={2}
        initial={{
          isPublic: true,
          name: "Party",
          description: "x",
          openSpots: 4,
        }}
      />,
    );
    expect(screen.getByText(/only 2 places are free/i)).toBeInTheDocument();
  });

  it("warns when the guest list takes every place", () => {
    render(
      <Harness
        room={0}
        listed={3}
        initial={{
          isPublic: true,
          name: "Party",
          description: "x",
          openSpots: 1,
        }}
      />,
    );
    expect(
      screen.getByText(/guest list takes every place/i),
    ).toBeInTheDocument();
  });
});
