import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CompanyDetailsLines } from "../CompanyDetailsLines";

describe("CompanyDetailsLines", () => {
  it("shows nothing for a detail that isn't confirmed", () => {
    const { container } = render(
      <CompanyDetailsLines
        company={{ address: null, registrationNumber: null }}
      />,
    );
    expect(container.textContent).toBe("");
  });

  it("shows each confirmed detail on its own", () => {
    render(
      <CompanyDetailsLines
        company={{ address: "Test address", registrationNumber: null }}
      />,
    );
    expect(screen.getByText("Address: Test address")).toBeTruthy();
    expect(screen.queryByText(/Registration number/)).toBeNull();
  });

  it("shows both once both are confirmed", () => {
    render(
      <CompanyDetailsLines
        company={{ address: "Test address", registrationNumber: "TEST-1" }}
      />,
    );
    expect(screen.getByText("Address: Test address")).toBeTruthy();
    expect(screen.getByText("Registration number: TEST-1")).toBeTruthy();
  });
});
