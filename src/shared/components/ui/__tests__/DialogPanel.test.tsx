import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import { ConfirmModal } from "@/shared/components/ConfirmModal";
import { DialogPanel } from "@/shared/components/ui/DialogPanel";

const escape = () => fireEvent.keyDown(document, { key: "Escape" });

function Page({ field = false }: { field?: boolean }) {
  const [members, setMembers] = useState(false);
  const [confirm, setConfirm] = useState(false);
  return (
    <>
      <button onClick={() => setMembers(true)}>Open members</button>
      {members && (
        <DialogPanel label="Members" onEscape={() => setMembers(false)}>
          {field && <input aria-label="Search" autoFocus />}
          <button onClick={() => setConfirm(true)}>Remove</button>
          {confirm && (
            <ConfirmModal
              title="Remove member?"
              description="They leave the group."
              onConfirm={() => {}}
              onClose={() => setConfirm(false)}
            />
          )}
        </DialogPanel>
      )}
    </>
  );
}

const open = (name: string) => {
  const button = screen.getByText(name);
  button.focus();
  fireEvent.click(button);
  return button;
};

describe("DialogPanel", () => {
  it("is a named dialog that takes the focus and gives it back", () => {
    render(<Page />);
    const opener = open("Open members");
    const dialog = screen.getByRole("dialog", { name: "Members" });
    expect(dialog).toHaveAttribute("aria-modal", "true");
    expect(dialog).toHaveFocus();
    escape();
    expect(dialog).not.toBeInTheDocument();
    expect(opener).toHaveFocus();
  });

  it("gives the focus back when a field took it on opening", () => {
    render(<Page field />);
    const opener = open("Open members");
    expect(screen.getByLabelText("Search")).toHaveFocus();
    escape();
    expect(opener).toHaveFocus();
  });

  it("lets only the top one react when one opens on another", () => {
    render(<Page />);
    open("Open members");
    const remove = open("Remove");
    const top = screen.getByRole("dialog", { name: "Remove member?" });
    expect(top).toHaveFocus();
    screen.getByText("Confirm").focus();
    fireEvent.keyDown(document, { key: "Tab" });
    expect(screen.getByLabelText("Close")).toHaveFocus();

    escape();
    expect(top).not.toBeInTheDocument();
    expect(screen.getByRole("dialog", { name: "Members" })).toBeInTheDocument();
    expect(remove).toHaveFocus();
    escape();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("stays open on Escape while a request is running", () => {
    const onClose = vi.fn();
    render(
      <ConfirmModal
        title="Leave?"
        description=""
        isPending
        onConfirm={() => {}}
        onClose={onClose}
      />,
    );
    escape();
    expect(onClose).not.toHaveBeenCalled();
  });
});
