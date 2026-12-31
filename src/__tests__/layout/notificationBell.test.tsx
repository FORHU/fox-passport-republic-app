import "@testing-library/jest-dom";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const h = vi.hoisted(() => ({ markAsRead: vi.fn() }));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/shared/hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications: [
      {
        id: "n1",
        userId: "u1",
        type: "general",
        title: "Welcome",
        message: "Hello there",
        isRead: false,
        metadata: {},
        createdAt: "2026-12-01T00:00:00.000Z",
      },
    ],
    unreadCount: 1,
    isLoading: false,
    markAsRead: h.markAsRead,
    markAllAsRead: vi.fn(),
  }),
}));

import NotificationBell from "@/shared/components/layout/NotificationBell";

describe("NotificationBell", () => {
  it("opens a notification from a button, so the keyboard can reach it", () => {
    render(<NotificationBell />);
    fireEvent.click(screen.getAllByRole("button")[0]);

    const row = screen.getByRole("button", { name: "Welcome" });
    expect(row).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(row);

    expect(h.markAsRead).toHaveBeenCalledWith("n1");
    expect(row).toHaveAttribute("aria-expanded", "true");
  });
});
