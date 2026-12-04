// @vitest-environment jsdom
import React from "react";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { VenueCoverage } from "../VenueCoverage";
import type { CoverageArea } from "@/features/venue/types/venue";

afterEach(cleanup);

describe("VenueCoverage on the venue page (mobile#498)", () => {
  it("says how far the venue serves", () => {
    render(<VenueCoverage area="city" />);

    expect(screen.getByText("Serves: City-wide")).toBeDefined();
    expect(screen.getByText("Throughout the city.")).toBeDefined();
  });

  it("shows nothing for a venue without an area", () => {
    const { container } = render(<VenueCoverage area={null} />);
    expect(container.textContent).toBe("");
  });

  it("shows nothing for an area this app doesn't know", () => {
    const { container } = render(
      <VenueCoverage area={"galactic" as CoverageArea} />,
    );
    expect(container.textContent).toBe("");
  });
});
