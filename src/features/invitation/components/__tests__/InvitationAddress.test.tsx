import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Invitation } from "@/features/invitation/types/invitation.types";

/** app#605: a private Place's address on the invitation page (api#840). */

const h = vi.hoisted(() => ({
  fetch: vi.fn(),
  respond: vi.fn(),
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
}));

vi.mock("@/features/invitation/api/invitations", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchInvitation: h.fetch,
  respondToInvitation: h.respond,
}));
vi.mock("sonner", () => ({ toast: h.toast }));
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => true,
}));

import { InvitationPageClient } from "../InvitationPageClient";
import { AuthFormSlots } from "../AuthFormSlots";
import { useAuthStore } from "@/shared/auth/useAuthStore";

const ADDRESS = "12 Sample Street";

const going = (over: Partial<Invitation> = {}): Invitation => ({
  event: {
    name: "Garden Party",
    startAt: "2026-12-13T08:00:00.000Z",
    city: "Makati",
    placeName: "Our garden",
    photoUrl: null,
    category: "social",
  },
  hostFirstName: "Rina",
  hostPhotoUrl: null,
  guestFirstName: "Gavi",
  status: "accepted",
  invitedAt: null,
  respondedAt: null,
  eventCancelled: false,
  hasAccount: true,
  inviteEmail: null,
  address: null,
  ...over,
});

const closed = (data: object = {}) => ({ response: { status: 409, data } });

const signedIn = (id: string | null) =>
  useAuthStore.setState({
    isAuthenticated: id !== null,
    user: id === null ? null : ({ id, name: "Gavi" } as never),
  });

function renderPage() {
  const client = new QueryClient({
    // As `QueryProvider` sets it: nothing is re-read on focus by default.
    defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthFormSlots signup={<p>Sign-up form</p>} other={<p>Other form</p>}>
        <InvitationPageClient token="tok" presetAnswer={null} />
      </AuthFormSlots>
    </QueryClientProvider>,
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  h.fetch.mockReset();
  h.respond.mockReset();
  sessionStorage.clear();
  signedIn(null);
  useAuthStore.setState({ isOpen: false, view: "login" });
});

describe("the address on an accepted invitation", () => {
  it("visible: shows it, with a map link", async () => {
    signedIn("u1");
    h.fetch.mockResolvedValue(
      going({ address: ADDRESS, addressStatus: "visible" }),
    );
    renderPage();
    expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Open in Maps" })).toHaveAttribute(
      "href",
      expect.stringContaining(encodeURIComponent(`Our garden, ${ADDRESS}`)),
    );
  });

  it("sign_in: asks for the account, and comes back here", async () => {
    h.fetch.mockResolvedValue(going({ addressStatus: "sign_in" }));
    renderPage();
    await userEvent.click(
      await screen.findByRole("button", { name: "Sign in to see the address" }),
    );
    expect(useAuthStore.getState().isOpen).toBe(true);
    expect(sessionStorage.getItem("fox_return_to")).toBe("/invite/tok");
    expect(screen.queryByText(/once you say yes/i)).toBeNull();
  });

  it("sign_in with no account yet: the sign-up form beside it is the one way in", async () => {
    h.fetch.mockResolvedValue(
      going({ addressStatus: "sign_in", hasAccount: false }),
    );
    renderPage();
    expect(await screen.findByText("Sign-up form")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Sign in to see the address" }),
    ).toBeNull();
  });

  it("link_account: links without asking to accept again, then shows it", async () => {
    signedIn("u1");
    h.fetch.mockResolvedValueOnce(
      going({ addressStatus: "link_account", hasAccount: false }),
    );
    const linked = going({ address: ADDRESS, addressStatus: "visible" });
    h.respond.mockResolvedValue(linked);
    h.fetch.mockResolvedValue(linked);
    renderPage();
    await userEvent.click(
      await screen.findByRole("button", { name: "Link invitation" }),
    );
    expect(h.respond).toHaveBeenCalledExactlyOnceWith("tok", "accepted");
    expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
    expect(h.toast.success).toHaveBeenCalled();
  });

  it("link_account: says so when this account can't hold it", async () => {
    signedIn("booker");
    const still = going({ addressStatus: "link_account", hasAccount: false });
    h.fetch.mockResolvedValue(still);
    h.respond.mockResolvedValue(still);
    renderPage();
    await userEvent.click(
      await screen.findByRole("button", { name: "Link invitation" }),
    );
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith(
        expect.stringContaining("email is verified"),
      ),
    );
    expect(h.toast.success).not.toHaveBeenCalled();
  });

  it("unavailable, or a status this version doesn't know: place and city only", async () => {
    signedIn("u1");
    for (const addressStatus of ["unavailable", "something_new"]) {
      // Even if an address came with it.
      h.fetch.mockResolvedValue(
        going({ address: ADDRESS, addressStatus: addressStatus as never }),
      );
      const { unmount } = renderPage();
      expect(await screen.findByText("Our garden · Makati")).toBeVisible();
      expect(screen.queryByText(ADDRESS)).toBeNull();
      expect(screen.queryByText(/exact address/i)).toBeNull();
      unmount();
    }
  });

  it("accept: promises it with the yes, and not after a yes", async () => {
    h.fetch.mockResolvedValue(
      going({ status: "declined", addressStatus: "accept" }),
    );
    renderPage();
    expect(
      await screen.findByText("Exact address once you say yes"),
    ).toBeInTheDocument();
  });
});

describe("with the API deployed today, which sends no addressStatus", () => {
  it("shows the address that comes with a yes", async () => {
    h.fetch.mockResolvedValue(going({ address: ADDRESS }));
    renderPage();
    expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
  });

  it("promises it before, and stays quiet when a yes has none", async () => {
    h.fetch.mockResolvedValueOnce(going({ status: "declined" }));
    const first = renderPage();
    expect(await screen.findByText(/once you say yes/i)).toBeInTheDocument();
    first.unmount();
    h.fetch.mockResolvedValueOnce(going());
    renderPage();
    expect(await screen.findByText("Our garden · Makati")).toBeInTheDocument();
    expect(screen.queryByText(/once you say yes/i)).toBeNull();
  });

  it("keeps the started notice as it was", async () => {
    h.fetch.mockRejectedValue(closed());
    renderPage();
    expect(await screen.findByText(/see you at the next one/i)).toBeVisible();
    expect(screen.queryByRole("region", { name: "Where it is" })).toBeNull();
  });
});

describe("once the event has started", () => {
  it("still shows an accepted guest the address", async () => {
    signedIn("u1");
    h.fetch.mockRejectedValue(
      closed({ address: ADDRESS, addressStatus: "visible" }),
    );
    renderPage();
    expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
    expect(screen.getByText(/already started/i)).toBeInTheDocument();
    expect(screen.queryByText(/see you at the next one/i)).toBeNull();
  });

  it("links a guest who said yes in time, and never offers to answer", async () => {
    signedIn("u1");
    h.fetch.mockRejectedValueOnce(
      closed({ address: null, addressStatus: "link_account" }),
    );
    h.fetch.mockRejectedValue(
      closed({ address: ADDRESS, addressStatus: "visible" }),
    );
    h.respond.mockResolvedValue(
      going({ address: ADDRESS, addressStatus: "visible" }),
    );
    renderPage();
    expect(screen.queryByRole("button", { name: "I'm going" })).toBeNull();
    await userEvent.click(
      await screen.findByRole("button", { name: "Link to my account" }),
    );
    expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
    expect(screen.getByText(/already started/i)).toBeInTheDocument();
    expect(screen.queryByText(/can't make it/i)).toBeNull();
  });

  it("asks a signed-out guest to sign in, and refuses politely when it can't link", async () => {
    h.fetch.mockRejectedValue(
      closed({ address: null, addressStatus: "sign_in" }),
    );
    const first = renderPage();
    expect(
      await screen.findByRole("button", { name: "Sign in to see the address" }),
    ).toBeInTheDocument();
    first.unmount();

    h.fetch.mockRejectedValue(
      closed({ address: null, addressStatus: "link_account" }),
    );
    h.respond.mockRejectedValue(closed());
    renderPage();
    await userEvent.click(
      await screen.findByRole("button", { name: "Link to my account" }),
    );
    await waitFor(() =>
      expect(h.toast.error).toHaveBeenCalledWith(
        "This invitation can't be linked to this account.",
      ),
    );
  });
});

describe("signed in with another email than the invited one", () => {
  const other = { hasAccount: false, addressStatus: "link_account" } as const;

  it("asks the host, shows nothing, and the address once they approve", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });
    try {
      signedIn("u1");
      const pending = going({ ...other, accountLink: "pending" });
      h.fetch.mockResolvedValueOnce(
        going({ ...other, accountLink: "needs_approval" }),
      );
      h.fetch.mockResolvedValueOnce(pending);
      h.respond.mockResolvedValue(pending);
      renderPage();
      const ask = await screen.findByRole("button", { name: "Ask the host" });
      expect(screen.queryByText("Link invitation")).toBeNull();
      await user.click(ask);
      expect(h.respond).toHaveBeenCalledExactlyOnceWith("tok", "accepted");
      expect(h.toast.success).toHaveBeenCalledWith(
        "We asked the host to approve your account.",
      );
      // Said once, not in the header and the ticket too.
      expect(await screen.findByText("Waiting for the host")).toBeVisible();
      expect(screen.getAllByText(/we asked the host/i)).toHaveLength(1);
      expect(screen.queryByRole("button", { name: "Ask the host" })).toBeNull();
      expect(screen.queryByText(ADDRESS)).toBeNull();

      // Approved while the page is open.
      h.fetch.mockResolvedValue(
        going({
          address: ADDRESS,
          addressStatus: "visible",
          accountLink: "linked",
        }),
      );
      await act(() => vi.advanceTimersByTimeAsync(61_000));
      expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
    }
  });

  it("declined: says so, with nothing to press", async () => {
    signedIn("u1");
    h.fetch.mockResolvedValue(going({ ...other, accountLink: "declined" }));
    renderPage();
    expect(
      await screen.findByText("The host didn't approve this account"),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /ask the host|link/i }),
    ).toBeNull();
  });

  it("declined, once the event has started: still says so", async () => {
    signedIn("u1");
    h.fetch.mockRejectedValue(
      closed({ ...other, address: null, accountLink: "declined" }),
    );
    renderPage();
    expect(
      await screen.findByText(/the host didn't approve this account/i),
    ).toBeInTheDocument();
  });

  it("can ask once the event has started", async () => {
    signedIn("u1");
    h.fetch.mockRejectedValueOnce(
      closed({ ...other, address: null, accountLink: "needs_approval" }),
    );
    h.fetch.mockRejectedValue(
      closed({ ...other, address: null, accountLink: "pending" }),
    );
    h.respond.mockResolvedValue(going({ ...other, accountLink: "pending" }));
    renderPage();
    await userEvent.click(
      await screen.findByRole("button", { name: "Ask the host" }),
    );
    expect(await screen.findByText(/we asked the host/i)).toBeInTheDocument();
    expect(screen.getByText(/already started/i)).toBeInTheDocument();
  });
});

describe("when who may see it changes", () => {
  it("reads the invitation again when an account signs in", async () => {
    h.fetch.mockResolvedValueOnce(going({ addressStatus: "sign_in" }));
    h.fetch.mockResolvedValue(
      going({ address: ADDRESS, addressStatus: "visible" }),
    );
    renderPage();
    await screen.findByRole("button", { name: "Sign in to see the address" });
    act(() => signedIn("u1"));
    expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
  });

  it("drops an address the API stops sending", async () => {
    signedIn("u1");
    h.fetch.mockResolvedValueOnce(
      going({ address: ADDRESS, addressStatus: "visible" }),
    );
    h.fetch.mockResolvedValue(going({ addressStatus: "unavailable" }));
    renderPage();
    expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
    act(() => {
      window.dispatchEvent(new Event("visibilitychange"));
    });
    await waitFor(() => expect(screen.queryByText(ADDRESS)).toBeNull());
  });

  it("drops a started event's address when the API does, while it stays open", async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    try {
      signedIn("u1");
      h.fetch.mockRejectedValueOnce(
        closed({ address: ADDRESS, addressStatus: "visible" }),
      );
      h.fetch.mockRejectedValue(
        closed({ address: null, addressStatus: "unavailable" }),
      );
      renderPage();
      expect(await screen.findByText(ADDRESS)).toBeInTheDocument();
      await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));
      expect(screen.queryByText(ADDRESS)).toBeNull();
      expect(h.fetch).toHaveBeenCalledTimes(2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("drops it on a lost connection but keeps the page, and when the link stops working", async () => {
    signedIn("u1");
    h.fetch.mockResolvedValueOnce(
      going({ address: ADDRESS, addressStatus: "visible" }),
    );
    h.fetch.mockRejectedValueOnce(new Error("offline"));
    h.fetch.mockRejectedValue({ response: { status: 404 } });
    renderPage();
    await screen.findByText(ADDRESS);
    const look = () =>
      act(async () => {
        window.dispatchEvent(new Event("visibilitychange"));
      });
    await look();
    await waitFor(() => expect(h.fetch).toHaveBeenCalledTimes(2));
    await waitFor(() => expect(screen.queryByText(ADDRESS)).toBeNull());
    expect(screen.getByText("You're going")).toBeInTheDocument();
    await look();
    expect(await screen.findByText(/link doesn't work/i)).toBeInTheDocument();
    expect(screen.queryByText(ADDRESS)).toBeNull();
  });
});
