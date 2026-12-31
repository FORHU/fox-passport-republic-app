import "@testing-library/jest-dom";
import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { KPICards } from "@/features/dashboard/components/KPICards";

const base = { totalBookings: 0, totalRevenue: 0 };

describe("KPICards rating", () => {
  it("says there are no reviews when the API sends null (api#985)", () => {
    render(<KPICards stats={{ ...base, rating: null }} />);
    expect(screen.getByText("No reviews yet")).toBeInTheDocument();
    expect(screen.queryByText("5.0")).not.toBeInTheDocument();
  });

  it("shows a real rating", () => {
    render(<KPICards stats={{ ...base, rating: 4.25 }} />);
    expect(screen.getByText("4.3")).toBeInTheDocument();
    expect(screen.queryByText("No reviews yet")).not.toBeInTheDocument();
  });
});
