import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { BlockRangeForm } from "../BlockRangeForm";

const NOW = new Date("2026-11-16T04:00:00Z");
const day = (n: number) => screen.getByText(String(n), { selector: "button" });
const openStart = () =>
  fireEvent.click(screen.getAllByRole("button", { name: /^Open calendar/ })[0]);
const openEnd = () =>
  fireEvent.click(screen.getAllByRole("button", { name: /^Open calendar/ })[1]);

describe("BlockRangeForm", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(NOW);
  });
  afterEach(() => vi.useRealTimers());

  it("blocks a single day when no end is picked", async () => {
    const onBlock = vi.fn(async () => {});
    render(<BlockRangeForm onBlock={onBlock} />);
    const submit = screen.getByRole("button", { name: "Block these days" });
    expect(submit).toBeDisabled();
    openStart();
    fireEvent.click(day(20));
    fireEvent.click(submit);
    await waitFor(() =>
      expect(onBlock).toHaveBeenCalledWith(
        "2026-11-20",
        "2026-11-20",
        undefined,
      ),
    );
  });

  it("blocks a range with a note", async () => {
    const onBlock = vi.fn(async () => {});
    render(<BlockRangeForm onBlock={onBlock} withReason />);
    openStart();
    fireEvent.click(day(20));
    openEnd();
    fireEvent.click(day(26));
    fireEvent.change(screen.getByLabelText("Note for yourself (optional)"), {
      target: { value: " Holiday " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Block these days" }));
    await waitFor(() =>
      expect(onBlock).toHaveBeenCalledWith(
        "2026-11-20",
        "2026-11-26",
        "Holiday",
      ),
    );
  });

  it("offers unblocking only when asked to", async () => {
    const onUnblock = vi.fn(async () => {});
    const { rerender } = render(<BlockRangeForm onBlock={vi.fn()} />);
    expect(
      screen.queryByRole("button", { name: "Unblock these days" }),
    ).toBeNull();
    rerender(<BlockRangeForm onBlock={vi.fn()} onUnblock={onUnblock} />);
    openStart();
    fireEvent.click(day(20));
    fireEvent.click(screen.getByRole("button", { name: "Unblock these days" }));
    await waitFor(() =>
      expect(onUnblock).toHaveBeenCalledWith("2026-11-20", "2026-11-20"),
    );
  });

  it("keeps the dates when saving fails, to retry", async () => {
    const onBlock = vi.fn(async () => {
      throw new Error("booked");
    });
    render(<BlockRangeForm onBlock={onBlock} />);
    openStart();
    fireEvent.click(day(20));
    fireEvent.click(screen.getByRole("button", { name: "Block these days" }));
    await waitFor(() => expect(onBlock).toHaveBeenCalled());
    expect(
      screen.getByRole("button", { name: "Block these days" }),
    ).not.toBeDisabled();
  });
});
