import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { authFetch, refreshSession, replace, toastError } = vi.hoisted(() => ({
  authFetch: vi.fn(),
  refreshSession: vi.fn(),
  replace: vi.fn(),
  toastError: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace }),
}));
vi.mock("@/shared/components/ui/Money", () => ({
  Money: ({ amount }: { amount: number }) => <span>{amount}</span>,
}));
vi.mock("@/shared/auth/auth-client", () => ({
  authClient: { $fetch: authFetch },
}));
vi.mock("@/shared/auth/session-api", async (orig) => ({
  ...(await orig<object>()),
  refreshSession,
}));
vi.mock("sonner", () => ({
  toast: { error: toastError, success: vi.fn() },
  Toaster: () => null,
}));
// The real charter must be scrolled to the end of both documents; that gate
// has its own behaviour, so here one click reads and accepts it.
vi.mock("@/features/auth/components/TermsPrivacyModal", () => ({
  TermsPrivacyModal: (p: {
    onAccept: () => void;
    onBothRead?: () => void;
    onClose: () => void;
  }) => (
    <button
      type="button"
      onClick={() => {
        p.onBothRead?.();
        p.onAccept();
        p.onClose();
      }}
    >
      Accept charter
    </button>
  ),
}));

import AuthModal from "@/features/auth/components/AuthModal";
import MobileAuthPage from "@/features/auth/components/MobileAuthPage";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { PASSWORD_MIN } from "@/shared/lib/passwordPolicy";

type User = ReturnType<typeof userEvent.setup>;

const HINT = `Minimum ${PASSWORD_MIN} characters`;
const PW = "Valid-Passw0rd!x";
const DETAILS_REQUIRED = [
  "First name is required",
  "Last name is required",
  "Email is required",
];
const PASSWORD_REQUIRED = ["Password is required", "Confirm your password"];
const TERMS_MESSAGE = "You must accept the Terms and Privacy Policy";

/** Answers the three sign-up calls as the API does (api#817). */
function answerSignUp() {
  authFetch.mockImplementation(async (path: string) => {
    if (path === "/sign-up/start") return { data: { success: true } };
    if (path === "/sign-up/verify-email") return { data: { token: "tok" } };
    if (path === "/sign-up/complete") return { data: { token: "session" } };
    return { error: { message: `unexpected ${path}` } };
  });
  refreshSession.mockResolvedValue({
    id: "u1",
    email: "fox@example.com",
    name: "Fox Mulder",
    needsCredentialSetup: true,
  });
}

function withQuery(ui: React.ReactNode) {
  return (
    <QueryClientProvider client={new QueryClient()}>{ui}</QueryClientProvider>
  );
}

function renderPopup() {
  useAuthStore.getState().openSignup();
  render(withQuery(<AuthModal />));
}

async function openMobileSignup(user: User) {
  render(withQuery(<MobileAuthPage />));
  await user.click(screen.getByRole("button", { name: "Create an account" }));
}

async function acceptTerms(user: User) {
  await user.click(screen.getByRole("checkbox"));
  await user.click(await screen.findByRole("button", { name: "Accept charter" }));
  await waitFor(() => expect(screen.getByRole("checkbox")).toBeChecked());
}

const press = (user: User, name: string) =>
  user.click(screen.getByRole("button", { name }));

/** Fills step 1 and 2 with the labels each layout uses. */
async function reachPassword(user: User, caps: boolean) {
  const l = (s: string) => (caps ? s.toUpperCase() : s);
  await user.type(screen.getByLabelText(l("First Name")), "Fox");
  await user.type(screen.getByLabelText(l("Last Name")), "Mulder");
  await user.type(screen.getByLabelText(l("Email Address")), "Fox@Example.com");
  await press(user, "Continue");
  await user.type(
    await screen.findByLabelText(caps ? "VERIFICATION CODE" : "Verification code"),
    "123456",
  );
  await press(user, "Verify Email");
  await screen.findByLabelText(l("Password"));
}

/** Every alert's text, by the id the field points at, for each invalid field. */
function describedAlerts() {
  return [...document.querySelectorAll('[aria-invalid="true"]')].map((el) => {
    const ids = (el.getAttribute("aria-describedby") ?? "").split(" ");
    return ids
      .map((id) => document.getElementById(id))
      .filter((n) => n?.getAttribute("role") === "alert")
      .map((n) => n!.textContent);
  });
}

beforeEach(() => {
  authFetch.mockReset();
  refreshSession.mockReset();
  replace.mockReset();
  toastError.mockReset();
  useAuthStore.setState({ isOpen: false, bookingSummary: null });
});

describe("Sign-up popup validation", () => {
  it("asks for names and the email first, with no username", () => {
    renderPopup();
    expect(screen.getByText(/Step 1 of 3/)).toBeInTheDocument();
    expect(screen.getByLabelText("FIRST NAME")).toBeInTheDocument();
    expect(screen.getByLabelText("MIDDLE NAME (OPTIONAL)")).toBeInTheDocument();
    expect(screen.getByLabelText("LAST NAME")).toBeInTheDocument();
    expect(screen.queryByLabelText("USERNAME")).toBeNull();
    expect(screen.queryByLabelText("PASSWORD")).toBeNull();
  });

  it("names every empty field on submit, focuses the first, and toasts once", async () => {
    const user = userEvent.setup();
    renderPopup();
    const form = screen.getByLabelText("FIRST NAME").closest("form")!;
    // No native check can cancel the submit before zod runs.
    expect(form.noValidate).toBe(true);
    await press(user, "Continue");

    for (const message of DETAILS_REQUIRED) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(toastError).toHaveBeenCalledTimes(1);
    expect(toastError).toHaveBeenCalledWith(
      "Please fix the highlighted fields",
      expect.anything(),
    );
    await waitFor(() => expect(screen.getByLabelText("FIRST NAME")).toHaveFocus());
    const alerts = describedAlerts();
    expect(alerts).toHaveLength(3);
    for (const linked of alerts) expect(linked).toHaveLength(1);
    expect(authFetch).not.toHaveBeenCalled();
  });

  it("says a malformed email needs to be valid", async () => {
    const user = userEvent.setup();
    renderPopup();
    await user.type(screen.getByLabelText("EMAIL ADDRESS"), "not-an-email");
    await press(user, "Continue");
    expect(
      await screen.findByText("Enter a valid email address"),
    ).toBeInTheDocument();
  });

  it("refuses a name with digits", async () => {
    const user = userEvent.setup();
    renderPopup();
    await user.type(screen.getByLabelText("FIRST NAME"), "F0x");
    await press(user, "Continue");
    expect(
      await screen.findByText("Name can only contain letters"),
    ).toBeInTheDocument();
  });

  it("goes back to the details from the code step, keeping them", async () => {
    answerSignUp();
    const user = userEvent.setup();
    renderPopup();
    await user.type(screen.getByLabelText("FIRST NAME"), "Fox");
    await user.type(screen.getByLabelText("LAST NAME"), "Mulder");
    await user.type(screen.getByLabelText("EMAIL ADDRESS"), "fox@example.com");
    await press(user, "Continue");
    expect(await screen.findByText(/Step 2 of 3/)).toBeInTheDocument();
    expect(screen.getByText("fox@example.com")).toBeInTheDocument();
    await press(user, "Change email");
    expect(await screen.findByLabelText("FIRST NAME")).toHaveValue("Fox");
    expect(screen.getByLabelText("EMAIL ADDRESS")).toHaveValue(
      "fox@example.com",
    );
  });

  it("shows the password rules, then every error and the terms on step 3", async () => {
    answerSignUp();
    const user = userEvent.setup();
    renderPopup();
    await reachPassword(user, true);
    expect(screen.getByText(/Step 3 of 3/)).toBeInTheDocument();
    expect(screen.getByLabelText("PASSWORD")).toHaveAccessibleDescription(
      expect.stringContaining(HINT),
    );
    // aria-required stays for screen readers; the native attribute is gone.
    expect(screen.getByRole("checkbox")).not.toHaveAttribute("required");
    expect(screen.getByRole("checkbox")).toHaveAttribute("aria-required", "true");

    await press(user, "Create account");
    for (const message of [...PASSWORD_REQUIRED, TERMS_MESSAGE]) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(screen.getByRole("checkbox")).toHaveAccessibleDescription(
      TERMS_MESSAGE,
    );
    expect(screen.getByLabelText("PASSWORD")).toHaveAccessibleDescription(
      expect.stringMatching(new RegExp(`${HINT}.*Password is required`)),
    );
    expect(describedAlerts()).toHaveLength(3);
  });

  it("says when the passwords do not match", async () => {
    answerSignUp();
    const user = userEvent.setup();
    renderPopup();
    await reachPassword(user, true);
    await user.type(screen.getByLabelText("PASSWORD"), PW);
    await user.type(screen.getByLabelText("CONFIRM PASSWORD"), `${PW}-other`);
    await press(user, "Create account");
    expect(await screen.findByText("Passwords do not match")).toBeInTheDocument();
  });

  it("verifies the email, then creates the account and goes to account setup", async () => {
    answerSignUp();
    const user = userEvent.setup();
    renderPopup();
    await reachPassword(user, true);
    await user.type(screen.getByLabelText("PASSWORD"), PW);
    await user.type(screen.getByLabelText("CONFIRM PASSWORD"), PW);
    await acceptTerms(user);
    await press(user, "Create account");

    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/account-setup?then=onboarding"),
    );
    const calls = authFetch.mock.calls.map(([path, init]) => [path, init.body]);
    expect(calls).toEqual([
      ["/sign-up/start", { email: "fox@example.com" }],
      ["/sign-up/verify-email", { email: "fox@example.com", otp: "123456" }],
      [
        "/sign-up/complete",
        {
          email: "fox@example.com",
          token: "tok",
          firstName: "Fox",
          lastName: "Mulder",
          password: PW,
        },
      ],
    ]);
    expect(toastError).not.toHaveBeenCalled();
  });
});

describe("/auth mobile sign-up validation", () => {
  it("shows every details error, then every password error and the terms", async () => {
    answerSignUp();
    const user = userEvent.setup();
    await openMobileSignup(user);
    await press(user, "Continue");
    for (const message of DETAILS_REQUIRED) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(toastError).toHaveBeenCalledWith(
      "Please fix the highlighted fields",
      expect.anything(),
    );

    await reachPassword(user, false);
    expect(screen.getByLabelText("Password")).toHaveAccessibleDescription(
      expect.stringContaining(HINT),
    );
    await press(user, "Create account");
    for (const message of [...PASSWORD_REQUIRED, TERMS_MESSAGE]) {
      expect(await screen.findByText(message)).toBeInTheDocument();
    }
    expect(screen.getByText(new RegExp(HINT))).toBeVisible();
  });

  it("creates the account in three steps", async () => {
    answerSignUp();
    const user = userEvent.setup();
    await openMobileSignup(user);
    await user.type(screen.getByLabelText("Middle Name (optional)"), "William");
    await reachPassword(user, false);
    await user.type(screen.getByLabelText("Password"), PW);
    await user.type(screen.getByLabelText("Confirm Password"), PW);
    await acceptTerms(user);
    await press(user, "Create account");

    await waitFor(() =>
      expect(authFetch).toHaveBeenCalledWith("/sign-up/complete", {
        method: "POST",
        body: {
          email: "fox@example.com",
          token: "tok",
          firstName: "Fox",
          middleName: "William",
          lastName: "Mulder",
          password: PW,
        },
      }),
    );
    await waitFor(() =>
      expect(replace).toHaveBeenCalledWith("/account-setup?then=onboarding"),
    );
  });
});
