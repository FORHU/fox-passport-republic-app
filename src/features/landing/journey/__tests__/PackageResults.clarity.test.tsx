/**
 * WUIX-02 (app#590): /packages says what a package is and points to Foxers
 * for a single Provider; a chosen date is never shown as a filter or a
 * promise; empty results widen the search without dropping the date; an
 * error can be retried.
 */
import React from "react";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const router = vi.hoisted(() => ({ push: vi.fn() }));
const api = vi.hoisted(() => ({ get: vi.fn() }));
let currentParams = new URLSearchParams();

vi.mock("next/navigation", () => ({
  useRouter: () => router,
  useSearchParams: () => currentParams,
}));
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("@/shared/components/ui/Money", () => ({
  Money: ({ amount }: { amount: number }) => <>{amount}</>,
}));

import PackageResults from "../PackageResults";

function renderPackages(qs = "") {
  currentParams = new URLSearchParams(qs);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <PackageResults />
    </QueryClientProvider>,
  );
}

const onePackage = {
  id: "t1",
  name: "Garden Wedding",
  targetCity: "Cebu",
  targetCountry: "PH",
  estimatedTotal: 50000,
  images: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue({ data: { data: [] } });
});

describe("PackageResults clarity (WUIX-02)", () => {
  it("says what a package is and links to Foxers for one Provider", () => {
    renderPackages();
    expect(screen.getByText(/ready-made events/i)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Browse Foxers" })).toHaveAttribute(
      "href",
      "/search",
    );
  });

  it("shows the date as 'for' a day and says it isn't a filter, with results", async () => {
    api.get.mockResolvedValue({ data: { data: [onePackage] } });
    renderPackages("startDate=2026-12-20");
    expect(await screen.findByText("Garden Wedding")).toBeInTheDocument();
    expect(screen.getByText(/· for /)).toBeInTheDocument();
    expect(screen.getByText(/aren't filtered by date/i)).toBeInTheDocument();
  });

  it("keeps the date note when nothing matches", async () => {
    renderPackages("city=Cebu&startDate=2026-12-20");
    expect(await screen.findByText(/widen the search/i)).toBeInTheDocument();
    expect(screen.getByText(/confirmed when you reserve/i)).toBeInTheDocument();
  });

  it("does not ask the API to filter by date", async () => {
    renderPackages("category=wedding&city=Cebu&startDate=2026-12-20");
    await waitFor(() => expect(api.get).toHaveBeenCalled());
    const [, { params }] = api.get.mock.calls[0];
    expect(params).toEqual({ category: "wedding", city: "Cebu", limit: 24 });
  });

  it("widens to any city, keeping kind and date", async () => {
    renderPackages("category=wedding&city=Cebu&label=Cebu&startDate=2026-12-20");
    fireEvent.click(await screen.findByRole("button", { name: "Any city" }));
    expect(router.push).toHaveBeenCalledWith(
      "/packages?category=wedding&startDate=2026-12-20",
      { scroll: false },
    );
  });

  it("widens to any kind of event, keeping city and date", async () => {
    renderPackages("category=wedding&city=Cebu&startDate=2026-12-20");
    fireEvent.click(await screen.findByRole("button", { name: "Any kind of event" }));
    expect(router.push).toHaveBeenCalledWith(
      "/packages?city=Cebu&startDate=2026-12-20",
      { scroll: false },
    );
  });

  it("offers only Foxers when there are no filters to widen", async () => {
    renderPackages();
    expect(await screen.findByText(/no packages are open/i)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Any city" })).toBeNull();
    expect(screen.getByRole("link", { name: /browse foxers instead/i })).toHaveAttribute(
      "href",
      "/search",
    );
  });

  it("retries after an error", async () => {
    api.get.mockRejectedValueOnce(new Error("offline"));
    renderPackages();
    fireEvent.click(await screen.findByRole("button", { name: "Try again" }));
    await waitFor(() => expect(api.get).toHaveBeenCalledTimes(2));
  });
});
