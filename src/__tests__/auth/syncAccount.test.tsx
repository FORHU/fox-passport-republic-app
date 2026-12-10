import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import type { User } from "@/shared/auth/types";

const mockApiGet = vi.hoisted(() => vi.fn());
const mockToastSuccess = vi.hoisted(() => vi.fn());
const mockToastError = vi.hoisted(() => vi.fn());

vi.mock("next/image", () => ({
  default: ({ alt, priority: _priority, ...props }: Record<string, unknown>) => (
    <img src="mock.png" alt={String(alt ?? "")} {...props} />
  ),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
  usePathname: () => "/",
}));
vi.mock("@/shared/lib/axios", () => ({
  default: { get: mockApiGet },
}));
vi.mock("@/shared/auth/auth-client", () => ({
  authClient: { signIn: { social: vi.fn() } },
}));
vi.mock("sonner", () => ({
  toast: {
    success: mockToastSuccess,
    error: mockToastError,
  },
}));
vi.mock("@/shared/hooks/useUnreadMessagesCount", () => ({
  useUnreadMessagesCount: () => ({ unreadCount: 0 }),
}));
vi.mock("@/shared/providers/CurrencyProvider", () => ({
  useCurrency: () => ({ currency: "PHP", setCurrency: vi.fn() }),
}));

import { useAuthStore } from "@/shared/auth/useAuthStore";
import { refreshSession, syncSession } from "@/shared/auth/session-api";
import {
  getSyncSessionErrorMessage,
  mergeSyncedUser,
  SYNC_SESSION_MESSAGES,
} from "@/shared/auth/sync-session-utils";
import UserMenuButton from "@/shared/components/layout/UserMenuButton";

const wrapper = ({ children }: { children: ReactNode }) => (
  <QueryClientProvider client={new QueryClient()}>
    {children}
  </QueryClientProvider>
);

const BASE_USER: User = {
  id: "user-1",
  email: "foxer@example.com",
  username: "foxer1",
  name: "Foxer One",
  systemRole: "user",
  roleType: ["venueFoxer"],
  isEmailVerified: true,
  identityVerifiedAt: "2026-11-01T00:00:00.000Z",
  mobileNumber: "+639171234567",
  country: "PH",
  city: "Manila",
};

describe("sync-session-utils", () => {
  it("merges refreshed fields into the same user without losing existing fields", () => {
    const merged = mergeSyncedUser(BASE_USER, {
      id: "user-1",
      email: "foxer@example.com",
      username: "foxer1",
      name: "Foxer One Updated",
      systemRole: "user",
      roleType: ["venueFoxer", "providerFoxer"],
    });

    expect(merged.name).toBe("Foxer One Updated");
    expect(merged.roleType).toEqual(["venueFoxer", "providerFoxer"]);
    expect(merged.isEmailVerified).toBe(true);
    expect(merged.identityVerifiedAt).toBe("2026-11-01T00:00:00.000Z");
    expect(merged.mobileNumber).toBe("+639171234567");
  });

  it("replaces user completely when the account id changes", () => {
    const other: User = {
      id: "user-2",
      email: "other@example.com",
      username: "other",
      name: "Other User",
      systemRole: "user",
      roleType: [],
    };
    const merged = mergeSyncedUser(BASE_USER, other);

    expect(merged).toEqual(other);
    expect(merged.mobileNumber).toBeUndefined();
    expect(merged.isEmailVerified).toBeUndefined();
  });

  it("classifies 401 / REAUTH_REQUIRED, 429, network, and 5xx/proxy errors accurately", () => {
    expect(
      getSyncSessionErrorMessage({
        response: { status: 401, data: { code: "REAUTH_REQUIRED" } },
      }),
    ).toBe(SYNC_SESSION_MESSAGES.reauth);

    expect(getSyncSessionErrorMessage({ response: { status: 401 } })).toBe(
      SYNC_SESSION_MESSAGES.reauth,
    );

    expect(getSyncSessionErrorMessage({ response: { status: 429 } })).toBe(
      SYNC_SESSION_MESSAGES.rateLimit,
    );

    expect(getSyncSessionErrorMessage({ response: { status: 503 } })).toBe(
      SYNC_SESSION_MESSAGES.temporary,
    );

    expect(getSyncSessionErrorMessage({ response: { status: 500 } })).toBe(
      SYNC_SESSION_MESSAGES.temporary,
    );

    expect(getSyncSessionErrorMessage({ response: { status: 403 } })).toBe(
      SYNC_SESSION_MESSAGES.temporary,
    );

    expect(getSyncSessionErrorMessage({ code: "ERR_NETWORK" })).toBe(
      SYNC_SESSION_MESSAGES.network,
    );

    expect(getSyncSessionErrorMessage({ request: {} })).toBe(
      SYNC_SESSION_MESSAGES.network,
    );

    expect(getSyncSessionErrorMessage(new Error("Unexpected"))).toBe(
      SYNC_SESSION_MESSAGES.temporary,
    );
  });
});

describe("session-api", () => {
  beforeEach(() => {
    mockApiGet.mockReset();
  });

  it("syncSession returns the user payload and propagates errors", async () => {
    mockApiGet.mockResolvedValueOnce({ data: { data: BASE_USER } });
    await expect(syncSession()).resolves.toEqual(BASE_USER);

    mockApiGet.mockResolvedValueOnce({ data: { data: {} } });
    await expect(syncSession()).resolves.toBeNull();

    const serverErr = { response: { status: 503 } };
    mockApiGet.mockRejectedValueOnce(serverErr);
    await expect(syncSession()).rejects.toBe(serverErr);
  });

  it("refreshSession keeps silent null fallback on failure", async () => {
    mockApiGet.mockRejectedValueOnce({ response: { status: 500 } });
    await expect(refreshSession()).resolves.toBeNull();
  });
});

describe("UserMenuButton Sync Account (app#531)", () => {
  beforeEach(() => {
    localStorage.clear();
    mockApiGet.mockReset();
    mockToastSuccess.mockReset();
    mockToastError.mockReset();
    useAuthStore.getState().login({ user: BASE_USER });
  });

  afterEach(() => {
    cleanup();
  });

  it("merges refreshed user data on success and preserves existing fields", async () => {
    mockApiGet.mockResolvedValueOnce({ data: { data: BASE_USER } });
    render(<UserMenuButton />, { wrapper });
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    mockApiGet.mockResolvedValueOnce({
      data: {
        data: {
          id: BASE_USER.id,
          email: BASE_USER.email,
          username: BASE_USER.username,
          name: BASE_USER.name,
          systemRole: "user",
          roleType: ["venueFoxer", "providerFoxer"],
          isEmailVerified: true,
          identityVerifiedAt: BASE_USER.identityVerifiedAt,
        },
      },
    });

    fireEvent.click(screen.getByRole("button", { name: "User menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Sync Account/i }));

    await waitFor(() => {
      expect(mockToastSuccess).toHaveBeenCalledWith(
        "Account synced — your latest roles are now active",
      );
    });

    const stored = useAuthStore.getState().user;
    expect(stored?.roleType).toEqual(["venueFoxer", "providerFoxer"]);
    expect(stored?.isEmailVerified).toBe(true);
    expect(stored?.identityVerifiedAt).toBe(BASE_USER.identityVerifiedAt);
    expect(stored?.mobileNumber).toBe(BASE_USER.mobileNumber);
  });

  it("shows temporary error toast on 503/500 and keeps the user signed in", async () => {
    mockApiGet
      .mockResolvedValueOnce({ data: { data: BASE_USER } })
      .mockRejectedValueOnce({ response: { status: 503 } });

    render(<UserMenuButton />, { wrapper });
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "User menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Sync Account/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        SYNC_SESSION_MESSAGES.temporary,
      );
    });
    expect(mockToastError.mock.calls[0][0]).not.toMatch(/log out/i);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.id).toBe(BASE_USER.id);
  });

  it("shows rate-limit toast on 429 and keeps the user signed in", async () => {
    mockApiGet
      .mockResolvedValueOnce({ data: { data: BASE_USER } })
      .mockRejectedValueOnce({ response: { status: 429 } });

    render(<UserMenuButton />, { wrapper });
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "User menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Sync Account/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        SYNC_SESSION_MESSAGES.rateLimit,
      );
    });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it("shows network error toast when server is unreachable", async () => {
    mockApiGet
      .mockResolvedValueOnce({ data: { data: BASE_USER } })
      .mockRejectedValueOnce({ code: "ERR_NETWORK", message: "Network Error" });

    render(<UserMenuButton />, { wrapper });
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "User menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Sync Account/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        SYNC_SESSION_MESSAGES.network,
      );
    });
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
  });

  it("shows session-ended toast on 401 REAUTH_REQUIRED when sessionEpoch did not change", async () => {
    mockApiGet
      .mockResolvedValueOnce({ data: { data: BASE_USER } })
      .mockRejectedValueOnce({
        response: { status: 401, data: { code: "REAUTH_REQUIRED" } },
      });

    render(<UserMenuButton />, { wrapper });
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "User menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Sync Account/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(SYNC_SESSION_MESSAGES.reauth);
    });
  });

  it("suppresses error toast when the 401 interceptor already ended the session", async () => {
    let rejectSync!: (err: unknown) => void;
    mockApiGet
      .mockResolvedValueOnce({ data: { data: BASE_USER } })
      .mockImplementationOnce(
        () => new Promise((_, reject) => (rejectSync = reject)),
      );

    render(<UserMenuButton />, { wrapper });
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "User menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Sync Account/i }));

    act(() => {
      useAuthStore.getState().logout();
    });
    await act(async () => {
      rejectSync({
        response: { status: 401, data: { code: "REAUTH_REQUIRED" } },
      });
    });

    expect(mockToastError).not.toHaveBeenCalled();
    expect(mockToastSuccess).not.toHaveBeenCalled();
  });

  it("shows temporary error toast instead of log-out prompt when payload has no id", async () => {
    mockApiGet
      .mockResolvedValueOnce({ data: { data: BASE_USER } })
      .mockResolvedValueOnce({ data: { data: {} } });

    render(<UserMenuButton />, { wrapper });
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "User menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Sync Account/i }));

    await waitFor(() => {
      expect(mockToastError).toHaveBeenCalledWith(
        SYNC_SESSION_MESSAGES.temporary,
      );
    });
    expect(mockToastError.mock.calls[0][0]).not.toMatch(/log out/i);
    expect(useAuthStore.getState().user?.id).toBe(BASE_USER.id);
  });

  it("ignores stale sync response if another user signed in while in flight", async () => {
    let resolveSync!: (value: unknown) => void;
    mockApiGet
      .mockResolvedValueOnce({ data: { data: BASE_USER } })
      .mockImplementationOnce(
        () => new Promise((resolve) => (resolveSync = resolve)),
      );

    render(<UserMenuButton />, { wrapper });
    await waitFor(() => expect(mockApiGet).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole("button", { name: "User menu" }));
    fireEvent.click(screen.getByRole("button", { name: /Sync Account/i }));

    const userB: User = {
      id: "user-2",
      email: "b@example.com",
      username: "userb",
      name: "User B",
      systemRole: "user",
      roleType: [],
    };
    act(() => {
      useAuthStore.getState().login({ user: userB });
    });

    await act(async () => {
      resolveSync({ data: { data: BASE_USER } });
    });

    expect(useAuthStore.getState().user?.id).toBe("user-2");
    expect(mockToastSuccess).not.toHaveBeenCalled();
    expect(mockToastError).not.toHaveBeenCalled();
  });
});
