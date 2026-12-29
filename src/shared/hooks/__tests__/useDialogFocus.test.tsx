import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { useRef, useState } from "react";
import { describe, expect, it } from "vitest";
import { useDialogFocus } from "@/shared/hooks/useDialogFocus";

function Dialog({ onClose }: { onClose: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useDialogFocus(ref);
  return (
    <div ref={ref} role="dialog" aria-label="Confirm" tabIndex={-1}>
      <button onClick={onClose}>Back</button>
      <button>Pay</button>
    </div>
  );
}

function Page() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && <Dialog onClose={() => setOpen(false)} />}
    </>
  );
}

describe("useDialogFocus", () => {
  it("takes the focus, keeps Tab inside and gives the focus back", () => {
    render(<Page />);
    const opener = screen.getByText("Open");
    opener.focus();
    fireEvent.click(opener);
    expect(screen.getByRole("dialog")).toHaveFocus();

    const back = screen.getByText("Back");
    const pay = screen.getByText("Pay");
    pay.focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(back).toHaveFocus();
    fireEvent.keyDown(document, { key: "Tab", shiftKey: true });
    expect(pay).toHaveFocus();

    fireEvent.click(back);
    expect(opener).toHaveFocus();
  });
});
