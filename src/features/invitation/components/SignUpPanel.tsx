"use client";

import * as React from "react";
import AuthFormView from "@/features/auth/components/AuthFormView";
import SignupForm from "@/features/auth/components/SignupForm";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { rememberReturnTo, takeReturnTo } from "@/shared/auth/returnTo";

/**
 * Sign-up on the invitation page itself (decided 2026-12-04): a new guest who
 * said yes can sign up without opening anything, or put it off. The same
 * forms as the popup, so the code and log-in steps happen here too.
 */
export function SignUpPanel({
  token,
  inviteEmail,
  scrollTo,
  onLater,
}: {
  token: string;
  inviteEmail: string | null;
  /** A yes just given: on a phone, bring the form into view. */
  scrollTo: boolean;
  onLater: () => void;
}) {
  const view = useAuthStore((s) => s.view);
  const setView = useAuthStore((s) => s.setView);
  const ref = React.useRef<HTMLDivElement>(null);
  // The store starts on log-in: draw the form only once it's on sign-up.
  const [ready, setReady] = React.useState(false);

  React.useEffect(() => {
    rememberReturnTo(`/invite/${token}`);
    // A code still waiting to be entered stays on its screen.
    if (useAuthStore.getState().view !== "verify-email") setView("signup");
    setReady(true);
  }, [token, setView]);

  // After the stamp and confetti have played.
  React.useEffect(() => {
    if (!scrollTo || !window.matchMedia?.("(max-width: 767px)").matches) return;
    const t = setTimeout(
      () => ref.current?.scrollIntoView({ behavior: "smooth", block: "start" }),
      SCROLL_AFTER,
    );
    return () => clearTimeout(t);
  }, [scrollTo]);

  return (
    <div
      ref={ref}
      className="mt-3 scroll-mt-4 md:mt-0 rounded-2xl border border-accent/30 bg-surface p-4"
    >
      <h2 className="font-display text-lg font-bold leading-tight">
        Sign up to get your pass
      </h2>
      <p className="mt-1 text-[13px] leading-relaxed text-white/70">
        {inviteEmail
          ? `Use ${inviteEmail} and this invitation becomes yours.`
          : "Use your invited email and this invitation becomes yours."}
      </p>
      {/* Sign-up in its compact form, so it fits beside the ticket; the code
          and log-in screens that can follow are the usual ones. */}
      <div className="mt-3">
        {ready &&
          (view === "signup" ? <SignupForm compact /> : <AuthFormView />)}
      </div>
      <button
        type="button"
        onClick={() => {
          // Put off: a later sign-in goes where it normally would.
          takeReturnTo();
          onLater();
        }}
        className="mx-auto mt-1 block h-9 px-4 text-[13px] font-bold text-white/60 underline underline-offset-4 hover:text-white"
      >
        I&apos;ll do it later
      </button>
    </div>
  );
}

const SCROLL_AFTER = 1800;
