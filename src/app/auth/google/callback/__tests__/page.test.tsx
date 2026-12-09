import { describe, expect, it, vi, beforeEach } from "vitest";
import { render, waitFor } from "@testing-library/react";
import GoogleAuthCallbackPage from "../page";
import {
  ACCOUNT_NOT_LINKED,
  ACCOUNT_NOT_LINKED_MESSAGE,
} from "@/shared/auth/social-errors";

const mocks = vi.hoisted(() => ({
  params: {} as Record<string, string>,
  replace: vi.fn(),
  login: vi.fn(),
  refreshSession: vi.fn(),
  toastError: vi.fn(),
  toastSuccess: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ replace: mocks.replace }),
  useSearchParams: () => ({ get: (k: string) => mocks.params[k] ?? null }),
}));

vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: () => ({ login: mocks.login }),
}));

vi.mock("@/shared/auth/session-api", () => ({
  refreshSession: mocks.refreshSession,
}));

vi.mock("sonner", () => ({
  toast: {
    error: mocks.toastError,
    success: mocks.toastSuccess,
  },
}));

// Better Auth sets the session cookie before redirecting here; the page only
// loads who that is and decides where to go.
describe("GoogleAuthCallbackPage", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.params = {};
    mocks.refreshSession.mockResolvedValue(null);
    localStorage.clear();
    sessionStorage.clear();
  });

  it("redirects home when Better Auth reports an error", async () => {
    mocks.params = { error: "invalid_code" };

    render(<GoogleAuthCallbackPage />);

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/"));
    expect(mocks.refreshSession).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalled();
  });

  it("goes home without an error toast when the person cancels at Google", async () => {
    mocks.params = { error: "access_denied" };

    render(<GoogleAuthCallbackPage />);

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/"));
    expect(mocks.toastError).not.toHaveBeenCalled();
    expect(mocks.refreshSession).not.toHaveBeenCalled();
  });

  it("explains account_not_linked instead of showing the raw code", async () => {
    mocks.params = { error: ACCOUNT_NOT_LINKED };

    render(<GoogleAuthCallbackPage />);

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/"));
    expect(mocks.toastError).toHaveBeenCalledWith(
      ACCOUNT_NOT_LINKED_MESSAGE,
      expect.objectContaining({ duration: expect.any(Number) }),
    );
  });

  it("keeps the code in the message for other errors", async () => {
    mocks.params = { error: "invalid_code" };

    render(<GoogleAuthCallbackPage />);

    await waitFor(() =>
      expect(mocks.toastError).toHaveBeenCalledWith(
        "Google sign-in failed (invalid_code). Please try again.",
      ),
    );
  });

  it("redirects home when no session came back", async () => {
    render(<GoogleAuthCallbackPage />);

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/"));
    expect(mocks.login).not.toHaveBeenCalled();
    expect(mocks.toastError).toHaveBeenCalled();
  });

  it("lands an existing citizen on Foxers", async () => {
    const user = { id: "user-1", name: "Citizen" };
    mocks.refreshSession.mockResolvedValue(user);

    render(<GoogleAuthCallbackPage />);

    await waitFor(() => expect(mocks.replace).toHaveBeenCalledWith("/search"));
    expect(mocks.login).toHaveBeenCalledWith({ user });
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Welcome back!");
  });

  it("sends an existing Foxer to the creator dashboard", async () => {
    const user = { id: "user-3", name: "Foxer", roleType: ["venueFoxer"] };
    mocks.refreshSession.mockResolvedValue(user);

    render(<GoogleAuthCallbackPage />);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/creator-dashboard"),
    );
  });

  it("still resumes a remembered path over the dashboard", async () => {
    sessionStorage.setItem("fox_return_to", "/booking/config?templateId=t1");
    mocks.refreshSession.mockResolvedValue({ id: "user-4", name: "Citizen" });

    render(<GoogleAuthCallbackPage />);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith(
        "/booking/config?templateId=t1",
      ),
    );
  });

  it("sends a new Google user to onboarding", async () => {
    const user = { id: "user-2", name: "New Citizen" };
    mocks.params = { new: "1" };
    mocks.refreshSession.mockResolvedValue(user);

    render(<GoogleAuthCallbackPage />);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/onboarding"),
    );
    expect(localStorage.getItem("fp_new_user")).toBe("1");
    expect(mocks.toastSuccess).toHaveBeenCalledWith("Welcome!");
  });

  // api#419: a Google account without a username or password sets them first.
  it("sends a new Google user to account setup, then onboarding", async () => {
    mocks.params = { new: "1" };
    mocks.refreshSession.mockResolvedValue({
      id: "user-5",
      name: "New Citizen",
      needsCredentialSetup: true,
    });

    render(<GoogleAuthCallbackPage />);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith(
        "/account-setup?then=onboarding",
      ),
    );
    expect(localStorage.getItem("fp_new_user")).toBe("1");
  });

  it("sends a returning Google user without a password to account setup", async () => {
    sessionStorage.setItem("fox_return_to", "/booking/config?templateId=t1");
    mocks.refreshSession.mockResolvedValue({
      id: "user-6",
      name: "Citizen",
      needsCredentialSetup: true,
    });

    render(<GoogleAuthCallbackPage />);

    await waitFor(() =>
      expect(mocks.replace).toHaveBeenCalledWith("/account-setup"),
    );
    // The remembered path waits for after setup.
    expect(sessionStorage.getItem("fox_return_to")).toBe(
      "/booking/config?templateId=t1",
    );
  });
});
