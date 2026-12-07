// @vitest-environment jsdom
import React, { useState } from "react";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { CoverageAreaPicker } from "../venue-builder/CoverageAreaPicker";
import type { CoverageArea } from "@/features/venue/types/venue";

afterEach(cleanup);

function Harness({
  initial = null,
  onChange,
}: {
  initial?: CoverageArea | null;
  onChange?: (v: CoverageArea | null) => void;
}) {
  const [value, setValue] = useState<CoverageArea | null>(initial);
  return (
    <CoverageAreaPicker
      value={value}
      onChange={(v) => {
        setValue(v);
        onChange?.(v);
      }}
    />
  );
}

const radio = (name: RegExp) => screen.getByRole("radio", { name });

describe("CoverageAreaPicker (mobile#498 on the web)", () => {
  it("offers the six areas, narrowest first, in mobile's words", () => {
    render(<Harness />);

    expect(
      screen.getByRole("radiogroup", { name: "Coverage area" }),
    ).toBeDefined();
    expect(
      screen
        .getAllByRole("radio")
        .map((r) => r.querySelector("span")?.textContent),
    ).toEqual([
      "Local",
      "Municipal",
      "City-wide",
      "Province-wide",
      "National",
      "International",
    ]);
    expect(screen.getByText("Throughout the city.")).toBeDefined();
  });

  it("starts with nothing picked and no Clear", () => {
    render(<Harness />);

    expect(
      screen.getAllByRole("radio").every((r) => r.getAttribute("aria-checked") === "false"),
    ).toBe(true);
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
    // Tab still reaches the group, on the first card.
    expect(radio(/^Local/).getAttribute("tabindex")).toBe("0");
  });

  it("picks one area at a time", () => {
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);

    fireEvent.click(radio(/^City-wide/));
    fireEvent.click(radio(/^National/));

    expect(onChange).toHaveBeenLastCalledWith("national");
    expect(radio(/^National/).getAttribute("aria-checked")).toBe("true");
    expect(radio(/^City-wide/).getAttribute("aria-checked")).toBe("false");
    expect(radio(/^National/).getAttribute("tabindex")).toBe("0");
    expect(radio(/^City-wide/).getAttribute("tabindex")).toBe("-1");
  });

  it("moves the choice with the arrow keys, wrapping at the ends", () => {
    const onChange = vi.fn();
    render(<Harness initial="city" onChange={onChange} />);

    fireEvent.keyDown(radio(/^City-wide/), { key: "ArrowRight" });
    expect(onChange).toHaveBeenLastCalledWith("province");
    expect(document.activeElement).toBe(radio(/^Province-wide/));

    fireEvent.keyDown(radio(/^Province-wide/), { key: "ArrowUp" });
    expect(onChange).toHaveBeenLastCalledWith("city");

    fireEvent.keyDown(radio(/^City-wide/), { key: "End" });
    expect(onChange).toHaveBeenLastCalledWith("international");

    fireEvent.keyDown(radio(/^International/), { key: "ArrowDown" });
    expect(onChange).toHaveBeenLastCalledWith("local");
  });

  it("Clear puts it back to none", () => {
    const onChange = vi.fn();
    render(<Harness initial="province" onChange={onChange} />);

    fireEvent.click(screen.getByRole("button", { name: "Clear" }));

    expect(onChange).toHaveBeenLastCalledWith(null);
    expect(screen.queryByRole("button", { name: "Clear" })).toBeNull();
  });
});
