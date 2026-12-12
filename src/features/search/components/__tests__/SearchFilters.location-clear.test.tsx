/** api#182: clearing the location filter on /search leaves other filters intact. */
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";

const router = vi.hoisted(() => ({ push: vi.fn() }));
let currentParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => currentParams,
}));
vi.mock("@/shared/api/providerSpecialties", () => ({
  useProviderSpecialties: () => ({ data: [] }),
}));
vi.mock("@/shared/components/ui/CascadingLocationFields", () => ({
  CascadingLocationFields: () => <div data-testid="location-fields" />,
}));
vi.mock("@/shared/components/ui/Money", () => ({
  Money: ({ amount }: { amount: number | string }) => <>{amount}</>,
}));

import SearchFilters from "../SearchFilters";

beforeEach(() => {
  vi.clearAllMocks();
  currentParams = new URLSearchParams();
});

describe("SearchFilters location clear (api#182)", () => {
  it("hides Clear location when no location filter is active", () => {
    currentParams = new URLSearchParams("category=wedding&maxPrice=50000");
    render(<SearchFilters />);
    expect(
      screen.queryByRole("button", { name: "Clear location filter" }),
    ).not.toBeInTheDocument();
  });

  it("clears only location params while keeping category, query, and maxPrice", () => {
    currentParams = new URLSearchParams(
      "q=band&category=wedding&country=Philippines&city=Cebu&label=Cebu&lat=10.3&lng=123.9&maxPrice=50000",
    );
    render(<SearchFilters />);

    fireEvent.click(
      screen.getByRole("button", { name: "Clear location filter" }),
    );

    expect(router.push).toHaveBeenCalledWith(
      "/search?q=band&category=wedding&maxPrice=50000",
      { scroll: false },
    );
  });
});
