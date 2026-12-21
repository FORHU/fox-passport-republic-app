import "@testing-library/jest-dom";
import { describe, it, expect, vi, afterEach, beforeEach } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const nav = vi.hoisted(() => ({
  params: new URLSearchParams(),
  router: { push: vi.fn(), replace: vi.fn() },
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => nav.params,
  useRouter: () => nav.router,
}));
const api = vi.hoisted(() => ({ get: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("@/features/landing/components/sections/LandingHeader", () => ({
  default: () => null,
}));
vi.mock("@/features/search/components/SearchFilters", () => ({
  default: () => null,
  EVENT_KINDS: [],
  FILTER_PARAMS: ["q", "category", "specialty", "city", "maxPrice"],
}));
vi.mock("@/shared/api/providerSpecialties", () => ({
  useProviderSpecialties: () => ({ data: [] }),
}));

import SearchClient from "@/app/search/_components/SearchClient";

function renderSearch(qs: string) {
  nav.params = new URLSearchParams(qs);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <SearchClient />
    </QueryClientProvider>,
  );
}

const tabs = () =>
  within(screen.getByRole("tablist", { name: "Kind of Foxer" }))
    .getAllByRole("tab")
    .map((t) => t.textContent?.replace(/\d+$/, "").trim());

/**
 * WUIX-07 (app#586): gear and services are offerings a Provider owns, not
 * kinds of Foxer. The top tabs are All, Event Foxers and Providers; inside
 * Providers a switch narrows to Services & Talent or Gear. Old
 * `?type=gear` / `?type=service` links still land on the right list.
 */
describe("SearchClient Provider-first tabs", () => {
  beforeEach(() => {
    api.get.mockResolvedValue({
      data: { data: [], pagination: { page: 1, limit: 8, total: 0, totalPages: 0 } },
    });
  });
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows All, Event Foxers and Providers as the only kinds of Foxer", () => {
    renderSearch("");
    expect(tabs()).toEqual(["All", "Event Foxers", "Providers"]);
    expect(screen.queryByRole("group", { name: "Provider offerings" })).toBeNull();
    expect(screen.getByRole("heading", { level: 2, name: "Event Foxers" })).toBeInTheDocument();
    expect(screen.getByRole("heading", { level: 2, name: "Providers" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Gear" })).toBeNull();
  });

  it.each([
    ["gear", "Gear"],
    ["service", "Services & Talent"],
  ])("keeps ?type=%s links working under the Providers tab", (type, label) => {
    renderSearch(`type=${type}`);
    expect(screen.getByRole("tab", { name: /providers/i })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    const offerings = screen.getByRole("group", { name: "Provider offerings" });
    expect(within(offerings).getByRole("button", { name: new RegExp(label) })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    expect(screen.getByRole("heading", { level: 2, name: label })).toBeInTheDocument();
  });

  it("switches offerings through the URL type param", async () => {
    renderSearch("type=provider");
    const offerings = screen.getByRole("group", { name: "Provider offerings" });
    await userEvent.click(within(offerings).getByRole("button", { name: /gear/i }));
    expect(nav.router.push).toHaveBeenCalledWith("/search?type=gear", { scroll: false });
  });
});
