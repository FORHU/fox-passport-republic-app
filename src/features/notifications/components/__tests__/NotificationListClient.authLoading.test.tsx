import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";

/** app#506: opening /notifications by link or refresh while the login loads. */

const h = vi.hoisted(() => ({
  replace: vi.fn(),
  auth: { isAuthenticated: false, isLoading: true },
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: h.replace }),
}));

vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: () => h.auth,
}));

vi.mock("@/features/notifications/hooks/useNotifications", () => ({
  useNotifications: () => ({
    notifications: [],
    unreadCount: 0,
    isLoading: false,
    markAsRead: vi.fn(),
    markAllAsRead: vi.fn(),
  }),
}));

vi.mock("@/shared/components/layout/LandingHeader", () => ({
  default: () => <header data-testid="landing-header" />,
}));

vi.mock("sonner", () => ({ toast: { info: vi.fn() } }));

import NotificationListClient from "@/features/notifications/components/NotificationListClient";

beforeEach(() => vi.clearAllMocks());

describe("NotificationListClient while the saved login loads", () => {
  it("does not send anyone away until the login has loaded", async () => {
    h.auth = { isAuthenticated: false, isLoading: true };
    const { rerender } = render(<NotificationListClient />);
    // Longer than the page's own 300 ms opening delay.
    await new Promise((r) => setTimeout(r, 400));

    expect(h.replace).not.toHaveBeenCalled();

    // The saved login turns out to be a signed-in user: they stay.
    h.auth = { isAuthenticated: true, isLoading: false };
    rerender(<NotificationListClient />);
    await new Promise((r) => setTimeout(r, 50));

    expect(h.replace).not.toHaveBeenCalled();
    await waitFor(() =>
      expect(screen.getByTestId("landing-header")).toBeInTheDocument(),
    );
  });

  it("still sends a signed-out visitor home once the login has loaded", async () => {
    h.auth = { isAuthenticated: false, isLoading: false };
    render(<NotificationListClient />);

    await waitFor(() => expect(h.replace).toHaveBeenCalledWith("/"));
  });

  it("keeps a signed-in person on the page", async () => {
    h.auth = { isAuthenticated: true, isLoading: false };
    render(<NotificationListClient />);
    await new Promise((r) => setTimeout(r, 400));

    expect(h.replace).not.toHaveBeenCalled();
  });
});
