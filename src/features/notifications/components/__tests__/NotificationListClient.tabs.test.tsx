import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

/** app#492: the notifications page in tabs by kind. */

const note = (id: string, type: string, isRead = false) => ({
  id,
  userId: "u",
  type,
  title: `Title ${id}`,
  message: "",
  isRead,
  createdAt: "2026-12-07T09:00:00.000Z",
});

const items = [
  note("1", "BOOKING_INVITATION"),
  note("2", "BOOKING_CONFIRMED"),
  note("3", "PAYOUT"),
  note("4", "PAYMENT_REMINDER", true),
  note("5", "message_request"),
];

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: () => ({ isAuthenticated: true }),
}));
const h = vi.hoisted(() => ({ list: [] as unknown[] }));
vi.mock("@/features/notifications/hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications: h.list,
    unreadCount: (h.list as { isRead: boolean }[]).filter((n) => !n.isRead)
      .length,
    isLoading: false,
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  }),
}));
vi.mock("@/shared/components/layout/LandingHeader", () => ({
  default: () => <header />,
}));

import NotificationListClient from "@/features/notifications/components/NotificationListClient";

describe("NotificationListClient tabs", () => {
  it("shows every tab, with the unread count on the ones that have some", async () => {
    h.list = items;
    render(<NotificationListClient />);
    const tabs = await screen.findAllByRole("tab");
    expect(tabs.map((t) => t.textContent?.replace(/\d+$/, ""))).toEqual([
      "All",
      "Invitations",
      "Bookings",
      "Payments",
      "Messages",
      "Social",
      "Account",
    ]);
    // 4 unread overall; Payments has 1 unread of its 2; Social has none.
    expect(within(tabs[0]).getByLabelText("4 unread")).toBeInTheDocument();
    expect(within(tabs[3]).getByLabelText("1 unread")).toBeInTheDocument();
    expect(within(tabs[5]).queryByLabelText(/unread/)).toBeNull();
    // The All tab lists everything.
    expect(screen.getByText("Title 1")).toBeInTheDocument();
    expect(screen.getByText("Title 3")).toBeInTheDocument();
  });

  it("keeps the list a list inside the tab panel", async () => {
    h.list = items;
    render(<NotificationListClient />);
    const list = within(await screen.findByRole("tabpanel")).getByRole("list");
    expect(within(list).getAllByRole("listitem")).toHaveLength(items.length);
  });

  it("a tab shows only its own kind", async () => {
    h.list = items;
    render(<NotificationListClient />);
    await userEvent.click(await screen.findByRole("tab", { name: /Payments/ }));
    expect(screen.getByText("Title 3")).toBeInTheDocument();
    expect(screen.getByText("Title 4")).toBeInTheDocument();
    expect(screen.queryByText("Title 1")).toBeNull();
    expect(screen.queryByText("Title 5")).toBeNull();
    expect(screen.getByRole("tab", { name: /Payments/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
  });

  it("an empty tab says so", async () => {
    h.list = items;
    render(<NotificationListClient />);
    await userEvent.click(await screen.findByRole("tab", { name: /Social/ }));
    expect(screen.getByText("Nothing in social yet.")).toBeInTheDocument();
  });

  it("the arrow keys move between tabs", async () => {
    h.list = items;
    render(<NotificationListClient />);
    const all = await screen.findByRole("tab", { name: /^All/ });
    all.focus();
    await userEvent.keyboard("{ArrowRight}");
    expect(screen.getByRole("tab", { name: /Invitations/ })).toHaveAttribute(
      "aria-selected",
      "true",
    );
    expect(screen.getByText("Title 1")).toBeInTheDocument();
    expect(screen.queryByText("Title 2")).toBeNull();
  });

  it("with no notifications there are no tabs, only the empty page", async () => {
    h.list = [];
    render(<NotificationListClient />);
    expect(await screen.findByText("No notifications yet")).toBeInTheDocument();
    expect(screen.queryByRole("tab")).toBeNull();
  });
});
