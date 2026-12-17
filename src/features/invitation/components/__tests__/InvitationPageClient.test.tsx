import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { Invitation } from "@/features/invitation/types/invitation.types";

/** app#456: the page a guest's invitation link opens. */

const h = vi.hoisted(() => ({
  fetch: vi.fn(),
  respond: vi.fn(),
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn() }),
  reduce: { value: true },
}));

vi.mock("@/features/invitation/api/invitations", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  fetchInvitation: h.fetch,
  respondToInvitation: h.respond,
}));
vi.mock("sonner", () => ({ toast: h.toast }));
// Reduced motion by default: the cover opens on tap with no timers. A test
// turns it off to see the cover turn.
vi.mock("motion/react", async (importOriginal) => ({
  ...(await importOriginal<object>()),
  useReducedMotion: () => h.reduce.value,
}));

import { InvitationPageClient } from "../InvitationPageClient";
import { AuthFormSlots } from "../AuthFormSlots";
import { useAuthStore } from "@/shared/auth/useAuthStore";

const invitation = (over: Partial<Invitation> = {}): Invitation => ({
  event: {
    name: "Beach Sunset Party",
    startAt: "2026-12-13T08:00:00.000Z",
    city: "Makati",
    placeName: "Garden Hall",
    photoUrl: null,
    category: "social",
  },
  hostFirstName: "Rina",
  hostPhotoUrl: null,
  guestFirstName: "Gavi",
  status: "pending",
  invitedAt: "2026-12-04T00:00:00.000Z",
  respondedAt: null,
  eventCancelled: false,
  hasAccount: false,
  inviteEmail: "g***@yopmail.com",
  address: null,
  ...over,
});

const httpError = (status: number) =>
  Object.assign(new Error(`HTTP ${status}`), { response: { status } });

function renderPage(presetAnswer: "accepted" | "declined" | null = null) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <AuthFormSlots
        signup={
          <label>
            Email address
            <input />
          </label>
        }
        other={<p>Enter your code</p>}
      >
        <InvitationPageClient token="tok" presetAnswer={presetAnswer} />
      </AuthFormSlots>
    </QueryClientProvider>,
  );
}

const openSeal = async () =>
  userEvent.click(
    await screen.findByRole("button", { name: /open the invitation/i }),
  );

describe("InvitationPageClient", () => {
  beforeEach(() => {
    h.fetch.mockReset();
    h.respond.mockReset();
    h.toast.mockReset();
    h.reduce.value = true;
    useAuthStore.setState({ view: "login", isAuthenticated: false });
    sessionStorage.clear();
  });

  it("shows a loading state first", () => {
    h.fetch.mockReturnValue(new Promise(() => {}));
    renderPage();
    expect(
      screen.getByLabelText(/loading your invitation/i),
    ).toBeInTheDocument();
  });

  it("explains a link that doesn't work, an event that started, and one that was cancelled", async () => {
    h.fetch.mockRejectedValueOnce(httpError(404));
    const { unmount } = renderPage();
    expect(
      await screen.findByText(/doesn't work any more/i),
    ).toBeInTheDocument();
    unmount();

    h.fetch.mockRejectedValueOnce(httpError(409));
    const second = renderPage();
    expect(await screen.findByText(/already started/i)).toBeInTheDocument();
    second.unmount();

    h.fetch.mockResolvedValueOnce(invitation({ eventCancelled: true }));
    renderPage();
    expect(
      await screen.findByText(/rina cancelled this event/i),
    ).toBeInTheDocument();
  });

  it("lists who runs the door once the event has started, while it is on (api#802)", async () => {
    h.fetch.mockRejectedValueOnce({
      response: {
        status: 409,
        data: {
          doorTeam: [{ name: "Omar Owner", photo: null, role: "owner" }],
        },
      },
    });
    renderPage();
    expect(await screen.findByText(/already started/i)).toBeInTheDocument();
    expect(screen.getByText("Who runs the door")).toBeInTheDocument();
    expect(screen.getByText("Omar Owner")).toBeInTheDocument();
    expect(screen.queryByText(/see you at the next one/i)).toBeNull();
  });

  it("opens the envelope, then answers when the guest picks", async () => {
    h.fetch.mockResolvedValue(invitation());
    h.respond.mockResolvedValue(
      invitation({ status: "accepted", address: "12 Sample Street" }),
    );
    renderPage();
    expect(await screen.findByText("Rina invited you")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "I'm going" })).toBeNull();

    await openSeal();
    await userEvent.click(screen.getByRole("button", { name: "I'm going" }));
    expect(h.respond).toHaveBeenCalledWith("tok", "accepted");
    expect(await screen.findByText("You're going")).toBeInTheDocument();
    expect(screen.getAllByText("12 Sample Street").length).toBeGreaterThan(0);
  });

  it("with the email's answer it plays by itself, with no seal to tap, and sends the answer once watched", async () => {
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    h.fetch.mockResolvedValue(invitation());
    h.respond.mockResolvedValue(invitation({ status: "accepted" }));
    renderPage("accepted");
    expect(
      await screen.findByText(/we're sending it to rina/i),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /open the invitation/i }),
    ).toBeNull();

    await waitFor(
      () => expect(h.respond).toHaveBeenCalledWith("tok", "accepted"),
      { timeout: 3000 },
    );
    expect(h.respond).toHaveBeenCalledTimes(1);
    expect(
      await screen.findByText(/sent from your email/i),
    ).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /replay/i })).toBeInTheDocument();
  });

  it("holds the email's answer while the window isn't focused (a link scanner)", async () => {
    const focus = vi.spyOn(document, "hasFocus").mockReturnValue(false);
    h.fetch.mockResolvedValue(invitation());
    h.respond.mockResolvedValue(invitation({ status: "accepted" }));
    renderPage("accepted");
    await screen.findByText(/we're sending it to rina/i);
    await new Promise((r) => setTimeout(r, 1200));
    expect(h.respond).not.toHaveBeenCalled();

    focus.mockReturnValue(true);
    window.dispatchEvent(new Event("focus"));
    await waitFor(() => expect(h.respond).toHaveBeenCalledTimes(1));
  });

  it("keeps the ticket behind the cover while it turns, and a second tap skips to it", async () => {
    h.reduce.value = false;
    h.fetch.mockResolvedValue(invitation());
    renderPage();
    await openSeal();
    // The cover is turning: the ticket's buttons aren't there yet.
    expect(screen.queryByRole("button", { name: "I'm going" })).toBeNull();
    // Tapping the cover again skips the rest.
    await userEvent.click(screen.getByText("Invitation").closest("button")!);
    expect(
      await screen.findByRole("button", { name: "I'm going" }),
    ).toBeInTheDocument();
  });

  it("opens by itself after the cover has turned when nobody skips it", async () => {
    h.reduce.value = false;
    h.fetch.mockResolvedValue(invitation());
    renderPage();
    await openSeal();
    expect(
      await screen.findByRole(
        "button",
        { name: "I'm going" },
        { timeout: 3000 },
      ),
    ).toBeInTheDocument();
  });

  it("gives the buttons back when the email's answer fails to send", async () => {
    vi.spyOn(document, "hasFocus").mockReturnValue(true);
    h.fetch.mockResolvedValue(invitation());
    h.respond.mockRejectedValueOnce(httpError(500));
    renderPage("accepted");

    await waitFor(() => expect(h.respond).toHaveBeenCalledTimes(1), {
      timeout: 4000,
    });
    // Not stuck on "Sending…": the guest can answer by hand.
    const going = await screen.findByRole("button", { name: /i'm going/i });
    expect(screen.queryByText(/sending your answer/i)).toBeNull();
    expect(screen.queryByText(/we're sending it to rina/i)).toBeNull();
    expect(h.toast.error).toHaveBeenCalledWith(
      "Couldn't send your answer. Try again.",
    );

    h.respond.mockResolvedValueOnce(invitation({ status: "accepted" }));
    await userEvent.click(going);
    await waitFor(() => expect(h.respond).toHaveBeenCalledTimes(2));
    expect(h.respond).toHaveBeenLastCalledWith("tok", "accepted");
  });

  it("a new guest is shown how to get the app and sign up", async () => {
    h.fetch.mockResolvedValue(
      invitation({ status: "accepted", hasAccount: false }),
    );
    renderPage();
    expect(await screen.findByText("You're going")).toBeInTheDocument();
    expect(
      screen.getAllByText("Get the FoxPassport app").length,
    ).toBeGreaterThan(0);
    expect(screen.getByText(/g\*\*\*@yopmail\.com/)).toBeInTheDocument();
    expect(screen.queryByText("Your pass is ready")).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: /app store, coming soon/i }),
    );
    expect(h.toast).toHaveBeenCalledWith(expect.stringMatching(/coming soon/i));
  });

  it("someone already on FoxPassport skips sign-up: their pass is ready", async () => {
    h.fetch.mockResolvedValue(
      invitation({ status: "accepted", hasAccount: true, inviteEmail: null }),
    );
    renderPage();
    expect(await screen.findByText("Your pass is ready")).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Open FoxPassport" }),
    ).toHaveAttribute("href", "foxpassport://app/invite/tok");
    expect(screen.queryByText("Get the FoxPassport app")).toBeNull();
    expect(
      screen.queryByRole("button", { name: "Sign up on the web" }),
    ).toBeNull();
  });

  it("a new guest can sign up on the page without a click, or put it off", async () => {
    h.fetch.mockResolvedValue(invitation({ status: "accepted" }));
    renderPage();
    expect(
      await screen.findByText("Sign up to get your pass"),
    ).toBeInTheDocument();
    expect(await screen.findByLabelText(/email address/i)).toBeInTheDocument();
    expect(sessionStorage.getItem("fox_return_to")).toBe("/invite/tok");

    await userEvent.click(screen.getByRole("button", { name: /do it later/i }));
    expect(screen.queryByLabelText(/email address/i)).toBeNull();
    expect(sessionStorage.getItem("fox_return_to")).toBeNull();

    await userEvent.click(
      screen.getByRole("button", { name: "Sign up on the web" }),
    );
    expect(screen.getByLabelText(/email address/i)).toBeInTheDocument();
  });

  it("shows no sign-up form to someone signed in", async () => {
    useAuthStore.setState({ isAuthenticated: true });
    h.fetch.mockResolvedValue(invitation({ status: "accepted" }));
    renderPage();
    await screen.findByText("You're going");
    expect(screen.queryByText("Sign up to get your pass")).toBeNull();
  });

  it("stamps the ticket like a passport: entry for a yes, declined for a no", async () => {
    h.fetch.mockResolvedValueOnce(invitation({ status: "accepted" }));
    const first = renderPage();
    const going = await screen.findByRole("img", { name: "Going" });
    expect(going).toHaveTextContent("FoxPassport");
    expect(going).toHaveTextContent(/entry · 13 dec/i);
    first.unmount();

    h.fetch.mockResolvedValueOnce(invitation({ status: "declined" }));
    renderPage();
    const not = await screen.findByRole("img", { name: "Not going" });
    expect(not).toHaveTextContent(/declined · 13 dec/i);
  });

  it("an answered guest can change their mind", async () => {
    h.fetch.mockResolvedValue(invitation({ status: "declined" }));
    h.respond.mockResolvedValue(invitation({ status: "accepted" }));
    renderPage();
    expect(await screen.findByText("We let Rina know")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: /changed your mind/i }),
    );
    expect(h.respond).toHaveBeenCalledWith("tok", "accepted");
  });
});

describe("InvitationPageClient door team (app#511)", () => {
  beforeEach(() => {
    h.fetch.mockReset();
    h.reduce.value = true;
  });

  it.each(["pending", "accepted", "declined"] as const)(
    "shows who runs the door while the answer is %s",
    async (status) => {
      h.fetch.mockResolvedValue(
        invitation({
          status,
          hasAccount: true,
          doorTeam: [{ name: "Ana", photo: null, role: "check_in_helper" }],
        }),
      );
      renderPage();
      expect(
        await screen.findByRole("region", { name: "Who runs the door" }),
      ).toHaveTextContent("AnaDoor helper");
    },
  );
});
