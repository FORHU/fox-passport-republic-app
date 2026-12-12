/** api#182: clearing the city filter on /packages keeps category and date intact. */
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const router = vi.hoisted(() => ({ push: vi.fn() }));
let currentParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => currentParams,
}));
vi.mock("@/shared/lib/axios", () => ({
  default: { get: vi.fn(async () => ({ data: { data: [] } })) },
}));
vi.mock("@/shared/components/ui/Money", () => ({
  Money: ({ amount }: { amount: number }) => <>{amount}</>,
}));

import PackageResults from "../PackageResults";

function renderPackages() {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PackageResults />
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  currentParams = new URLSearchParams();
});

describe("PackageResults location clear (api#182)", () => {
  it("hides clear buttons when no city filter is active", () => {
    currentParams = new URLSearchParams("category=wedding");
    renderPackages();
    expect(
      screen.queryByRole("button", { name: /Clear location/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Clear city" }),
    ).not.toBeInTheDocument();
  });

  it("clears only city and label while preserving category and startDate", () => {
    currentParams = new URLSearchParams(
      "category=wedding&city=Cebu&label=Cebu&startDate=2026-12-20",
    );
    renderPackages();

    fireEvent.click(screen.getByRole("button", { name: /Clear location/i }));

    expect(router.push).toHaveBeenCalledWith(
      "/packages?category=wedding&startDate=2026-12-20",
      { scroll: false },
    );
  });

  it("also clears the city filter from the HeroSearch Where clear button", () => {
    currentParams = new URLSearchParams("city=Manila&label=Manila");
    renderPackages();

    fireEvent.click(screen.getByRole("button", { name: "Clear city" }));

    expect(router.push).toHaveBeenCalledWith("/packages", { scroll: false });
  });
});
