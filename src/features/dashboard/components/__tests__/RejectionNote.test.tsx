import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { RejectionNote } from "../RejectionNote";

/** D6: the owner reads why their listing was rejected. */
describe("RejectionNote", () => {
  it("shows the reason on a rejected or archived listing", () => {
    const { rerender } = render(
      <RejectionNote status="Rejected" reason="Photos are blurry." />,
    );
    expect(screen.getByText(/Photos are blurry\./)).toBeInTheDocument();
    rerender(<RejectionNote status="archived" reason="Missing pricing." />);
    expect(screen.getByText(/Missing pricing\./)).toBeInTheDocument();
  });

  it("shows nothing without a reason or on a live listing", () => {
    const { container, rerender } = render(
      <RejectionNote status="rejected" reason={null} />,
    );
    expect(container).toBeEmptyDOMElement();
    rerender(<RejectionNote status="Available" reason="Old reason" />);
    expect(container).toBeEmptyDOMElement();
  });
});
