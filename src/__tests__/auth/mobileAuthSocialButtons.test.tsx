import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const { startSocialSignIn } = vi.hoisted(() => ({
  startSocialSignIn: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn(), replace: vi.fn() }),
}));
vi.mock("@/shared/auth/session-api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/auth/session-api")>()),
  startSocialSignIn,
}));

import MobileAuthPage from "@/features/auth/components/MobileAuthPage";

function renderPage(initialView: "login" | "signup") {
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MobileAuthPage initialView={initialView} />
    </QueryClientProvider>,
  );
}

describe("narrow-screen auth page social sign-in (app#297)", () => {
  beforeEach(() => startSocialSignIn.mockClear());

  it.each(["login", "signup"] as const)(
    "the %s view offers Google and Facebook",
    (view) => {
      renderPage(view);
      expect(
        screen.getByRole("button", { name: "Continue with Google" }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole("button", { name: "Continue with Facebook" }),
      ).toBeInTheDocument();
    },
  );

  it.each(["login", "signup"] as const)(
    "the Facebook button in the %s view starts Facebook sign-in",
    async (view) => {
      const user = userEvent.setup();
      renderPage(view);
      await user.click(
        screen.getByRole("button", { name: "Continue with Facebook" }),
      );
      expect(startSocialSignIn).toHaveBeenCalledExactlyOnceWith("facebook");
    },
  );
});
