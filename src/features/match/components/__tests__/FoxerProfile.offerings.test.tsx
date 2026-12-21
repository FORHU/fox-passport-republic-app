import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Foxer, FoxerAsset, FoxerService } from "@/shared/api/foxers";
import FoxerProfile from "../FoxerProfile";

/**
 * WUIX-07: a Provider's offerings are every service (talent) and every piece
 * of gear they list. One kind must never hide the other, and each offering
 * books on its own standalone route.
 */

const push = vi.hoisted(() => vi.fn());
vi.mock("@/shared/api/foxers", () => ({ fetchFoxerById: vi.fn() }));
vi.mock("next/navigation", () => ({
  useParams: () => ({ id: "provider-1" }),
  useRouter: () => ({ push, back: vi.fn() }),
  usePathname: () => "/foxer/provider-1",
}));

const service: FoxerService = {
  id: "svc-1",
  name: "Wedding photography",
  category: "photography",
  price: 15000,
  billingRate: "event",
  tags: ["Weddings"],
  description: "Full-day coverage.",
  images: [{ url: "https://example.test/svc.jpg" }],
};

const asset: FoxerAsset = {
  id: "asset-1",
  name: "Line-array speaker set",
  category: "sound_system",
  price: 8000,
  billingRate: "day",
  description: "Two tops and a sub.",
  images: [{ url: "https://example.test/asset.jpg" }],
};

function provider(overrides: Partial<Foxer>): Foxer {
  return {
    id: "provider-1",
    name: "Cebu Sound & Lens",
    city: "Cebu City",
    roleType: ["providerFoxer"],
    createdAt: "2026-10-01T00:00:00.000Z",
    services: [],
    assets: [],
    ...overrides,
  };
}

function renderProfile(foxer: Foxer) {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <FoxerProfile initialFoxer={foxer} />
    </QueryClientProvider>,
  );
}

function section(name: string) {
  return screen.getByRole("heading", { level: 2, name }).closest("section")!;
}

describe("FoxerProfile offerings", () => {
  beforeEach(() => push.mockClear());

  it("shows services only, without an empty Gear section", async () => {
    renderProfile(provider({ services: [service] }));
    expect(screen.getByRole("heading", { level: 2, name: "Services & Talent" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Gear" })).not.toBeInTheDocument();
    await userEvent.click(within(section("Services & Talent")).getByRole("button", { name: /book now/i }));
    expect(push).toHaveBeenCalledWith("/booking/service/svc-1");
  });

  it("shows gear only, without an empty Services section", async () => {
    renderProfile(provider({ assets: [asset] }));
    expect(screen.getByRole("heading", { level: 2, name: "Gear" })).toBeInTheDocument();
    expect(screen.queryByRole("heading", { level: 2, name: "Services & Talent" })).not.toBeInTheDocument();
    await userEvent.click(within(section("Gear")).getByRole("button", { name: /rent now/i }));
    expect(push).toHaveBeenCalledWith("/booking/asset/asset-1");
  });

  it("shows both kinds when the Provider has both: gear no longer hides services", async () => {
    renderProfile(provider({ services: [service], assets: [asset] }));
    expect(within(section("Services & Talent")).getByText("Wedding photography")).toBeInTheDocument();
    expect(within(section("Gear")).getByText("Line-array speaker set")).toBeInTheDocument();

    await userEvent.click(within(section("Services & Talent")).getByRole("button", { name: /book now/i }));
    await userEvent.click(within(section("Gear")).getByRole("button", { name: /rent now/i }));
    expect(push).toHaveBeenNthCalledWith(1, "/booking/service/svc-1");
    expect(push).toHaveBeenNthCalledWith(2, "/booking/asset/asset-1");
  });

  it("counts and tags every offering", () => {
    renderProfile(provider({ services: [service], assets: [asset] }));
    expect(screen.getByText("Offerings")).toBeInTheDocument();
    // The chip card lists tags from both kinds; asset categories lose their underscores.
    const chips = screen.getByRole("heading", { level: 3, name: /skills & offerings/i }).parentElement!;
    expect(within(chips).getByText("Weddings")).toBeInTheDocument();
    expect(within(chips).getByText("sound system")).toBeInTheDocument();
  });
});
