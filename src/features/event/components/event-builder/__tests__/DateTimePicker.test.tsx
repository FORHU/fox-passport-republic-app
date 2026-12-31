import "@testing-library/jest-dom";
import { expect, it, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import DateTimePicker from "../DateTimePicker";

it("is read out as its label and the chosen date (app#646)", () => {
  render(
    <>
      <label id="when-label" htmlFor="when">
        When
      </label>
      <DateTimePicker
        id="when"
        labelledBy="when-label"
        value="2027-02-10T10:00"
        onChange={vi.fn()}
      />
    </>,
  );
  expect(screen.getByRole("button", { name: /^When .*2027/ })).toBeVisible();
});
