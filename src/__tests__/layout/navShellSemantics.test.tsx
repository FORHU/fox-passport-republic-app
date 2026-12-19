import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, within } from "@testing-library/react";

const nav = vi.hoisted(() => ({ pathname: "/" }));

vi.mock("next/image", () => ({
  default: ({ alt, priority: _priority, ...props }: any) => (
    <img src="mock.png" alt={alt ?? ""} {...props} />
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
  usePathname: () => nav.pathname,
}));

const mockAuthState = {
  user: { id: "u1", name: "Test User", email: "t@example.com" },
  isAuthenticated: true,
  isLoading: false,
  openLogin: vi.fn(),
  openSignup: vi.fn(),
  setUser: vi.fn(),
};
type MockAuthState = typeof mockAuthState;
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: Object.assign(
    <T,>(selector?: (s: MockAuthState) => T) =>
      selector ? selector(mockAuthState) : mockAuthState,
    { getState: () => mockAuthState },
  ),
  onAccountChange: () => () => {},
}));
vi.mock("@/shared/auth/useRoleAccess", () => ({
  useRoleAccess: () => ({
    isMayor: true,
    isHost: true,
    isFoxer: true,
    canManageEvents: true,
    canManageVenues: true,
    canManageInventory: true,
    canManageServices: true,
    canManagePerformers: true,
    canProposePartnerships: true,
    hasListings: true,
    canReceivePayouts: true,
  }),
  RoleAccess: {},
}));
vi.mock("@/shared/components/layout/NotificationBell", () => ({
  default: () => null,
}));
vi.mock("@/shared/components/layout/UserMenuButton", () => ({
  default: () => null,
}));
vi.mock("@/shared/hooks/useUnreadMessagesCount", () => ({
  useUnreadMessagesCount: () => ({ unreadCount: 0, isLoading: false }),
}));

import LandingHeader from "@/shared/components/layout/LandingHeader";
import MobileBottomNav from "@/shared/components/layout/MobileBottomNav";
import { DashboardHeader } from "@/features/dashboard/components/DashboardHeader";
import MobileCreatorBottomNav from "@/features/dashboard/components/MobileCreatorBottomNav";
import { isCreatorLinkActive } from "@/features/dashboard/hooks/useCreatorNavLinks";

const current = (root: HTMLElement) =>
  within(root)
    .queryAllByRole("link")
    .filter((a) => a.getAttribute("aria-current") === "page")
    .map((a) => a.getAttribute("href"));

/**
 * WUIX-01 (app#588): the Web nav shells showed the current page by colour
 * alone and none of their nav landmarks had a name, so a screen reader heard
 * several unnamed "navigation" regions and no "current page". Every shell now
 * names its nav and marks the active link the same way.
 */
describe("Web nav shells: names and current page", () => {
  beforeEach(() => {
    mockAuthState.isAuthenticated = true;
  });

  it("LandingHeader names its nav and marks the current tab, nested routes included", () => {
    nav.pathname = "/booking/abc123";
    render(<LandingHeader />);
    const main = screen.getAllByRole("navigation", { name: "Main" })[0];
    expect(current(main)).toEqual(["/booking"]);
  });

  it("LandingHeader marks nothing on a page outside the app nav", () => {
    nav.pathname = "/packages";
    render(<LandingHeader />);
    for (const n of screen.getAllByRole("navigation", { name: "Main" })) {
      expect(current(n)).toEqual([]);
    }
  });

  it.each([
    ["/search", "/search"],
    ["/republic", "/republic"],
    ["/user/u1", "/user/u1"],
  ])("MobileBottomNav is a named nav and marks %s as current", (path, href) => {
    nav.pathname = path;
    render(<MobileBottomNav />);
    expect(current(screen.getByRole("navigation", { name: "Main" }))).toEqual([href]);
  });

  it("DashboardHeader names both navs and marks the same current page in each", () => {
    nav.pathname = "/creator-dashboard/events/e1";
    render(<DashboardHeader />);
    const navs = screen.getAllByRole("navigation", { name: "Creator dashboard" });
    expect(navs).toHaveLength(2);
    for (const n of navs) expect(current(n)).toEqual(["/creator-dashboard/events"]);
  });
});

describe("isCreatorLinkActive", () => {
  it("matches Overview exactly and other links by whole segments", () => {
    expect(isCreatorLinkActive("/creator-dashboard", "/creator-dashboard")).toBe(true);
    expect(isCreatorLinkActive("/creator-dashboard/events", "/creator-dashboard")).toBe(false);
    expect(isCreatorLinkActive("/creator-dashboard/events", "/creator-dashboard/events")).toBe(true);
    expect(isCreatorLinkActive("/creator-dashboard/events/e1", "/creator-dashboard/events")).toBe(true);
    expect(isCreatorLinkActive("/creator-dashboard/events-archive", "/creator-dashboard/events")).toBe(false);
  });
});

describe("Mobile bottom nav keyboard focus and labels (WUIX-05)", () => {
  it("gives every tab the shared focus ring and a readable Republic label", () => {
    nav.pathname = "/republic";
    render(<MobileBottomNav />);
    const bar = screen.getByRole("navigation", { name: "Main" });
    const links = within(bar).getAllByRole("link");
    expect(links.length).toBeGreaterThan(0);
    for (const link of links) expect(link).toHaveClass("focus-ring");
    const republic = within(bar).getByRole("link", { name: "Republic" });
    expect(republic).toHaveTextContent("Republic");
    expect(republic).toHaveAttribute("aria-current", "page");
  });
});

describe("Mobile creator bottom nav (WUIX-05)", () => {
  it("is a named nav that marks the current tab and has the focus ring", () => {
    nav.pathname = "/creator-dashboard/earnings";
    render(<MobileCreatorBottomNav />);
    const bar = screen.getByRole("navigation", { name: "Creator dashboard" });
    const earnings = within(bar).getByRole("link", { name: "Earnings" });
    expect(earnings).toHaveAttribute("aria-current", "page");
    expect(earnings).toHaveClass("focus-ring");
    expect(within(bar).getByRole("link", { name: "Overview" })).not.toHaveAttribute("aria-current");
  });
});
