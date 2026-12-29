import "@testing-library/jest-dom";
import { expect, it, vi } from "vitest";
import { fireEvent, render, screen } from "@testing-library/react";
import { StyledSelect } from "../StyledSelect";

const setup = () =>
  render(
    <>
      <label id="type-label" htmlFor="type">
        Venue type
      </label>
      <StyledSelect
        id="type"
        labelledBy="type-label"
        value="bar"
        options={[
          { value: "bar", label: "Bar" },
          { value: "hall", label: "Hall" },
        ]}
        onChange={vi.fn()}
      />
    </>,
  );

/** A plain label would replace the value in what a screen reader says (app#646). */
it("is read out as its label and the chosen value", () => {
  setup();
  expect(screen.getByRole("button", { name: "Venue type Bar" })).toBeVisible();
});

it("opens from its label", () => {
  setup();
  fireEvent.click(screen.getByText("Venue type"));
  expect(screen.getByRole("button", { name: /Venue type/ })).toHaveAttribute(
    "aria-expanded",
    "true",
  );
});
