"use client";

import { useEffect, useState } from "react";
import { toast } from "sonner";
import {
  useCompleteSignUp,
  useStartSignUp,
  useVerifySignUpEmail,
} from "@/features/auth/hooks/useAuth";
import type {
  SignupDetailsFormData,
  SignupPasswordFormData,
} from "@/shared/lib/schema";

export type SignUpStep = "details" | "code" | "password";

export const SIGN_UP_STEPS: readonly SignUpStep[] = [
  "details",
  "code",
  "password",
];

/** Seconds before another code can be sent. */
export const RESEND_COOLDOWN_SECONDS = 30;

/** [seconds] as m:ss, as 0:24. */
export const clock = (seconds: number) =>
  `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;

/**
 * Sign-up in three steps (api#817), shared by the sign-up dialog and the
 * phone layout, which draw it their own way:
 *
 * 1. details: first, middle (optional) and last name, and the email.
 *    Continue mails a code; no account exists yet.
 * 2. code: the 6-digit code, for a one-time token. Resend after a countdown.
 * 3. password: creates the account and signs in; /account-setup then asks
 *    for a username.
 *
 * Back returns to the details with what was typed. Continue with the same
 * email goes back to where it was, without a new code; another email sends
 * one to it.
 */
export function useSignUpSteps() {
  const [step, setStep] = useState<SignUpStep>("details");
  const [details, setDetails] = useState<SignupDetailsFormData | null>(null);
  const [codeSentTo, setCodeSentTo] = useState<string | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [secondsLeft, setSecondsLeft] = useState(0);

  const start = useStartSignUp();
  const verify = useVerifySignUpEmail();
  const complete = useCompleteSignUp();

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => clearTimeout(timer);
  }, [secondsLeft]);

  const submitDetails = (data: SignupDetailsFormData) => {
    setDetails(data);
    if (data.email === codeSentTo) {
      setStep(token ? "password" : "code");
      return;
    }
    start.mutate(data.email, {
      onSuccess: () => {
        setCodeSentTo(data.email);
        setToken(null);
        setStep("code");
        setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      },
    });
  };

  const submitCode = (otpCode: string) => {
    if (!codeSentTo) return;
    verify.mutate(
      { email: codeSentTo, otpCode: otpCode.trim() },
      {
        onSuccess: (earned) => {
          setToken(earned);
          setStep("password");
        },
      },
    );
  };

  const resend = () => {
    if (!codeSentTo || secondsLeft > 0) return;
    start.mutate(codeSentTo, {
      onSuccess: () => {
        toast.success("A new code is on its way.");
        setSecondsLeft(RESEND_COOLDOWN_SECONDS);
      },
    });
  };

  const submitPassword = (data: SignupPasswordFormData) => {
    if (!details || !codeSentTo || !token) return;
    complete.mutate({
      email: codeSentTo,
      token,
      firstName: details.firstName,
      middleName: details.middleName || undefined,
      lastName: details.lastName,
      password: data.password,
    });
  };

  return {
    step,
    /** 1, 2 or 3, for "Step n of 3". */
    number: SIGN_UP_STEPS.indexOf(step) + 1,
    details,
    codeSentTo,
    secondsLeft,
    back: () => setStep("details"),
    submitDetails,
    submitCode,
    resend,
    submitPassword,
    sending: start.isPending,
    verifying: verify.isPending,
    creating: complete.isPending,
  };
}

export type SignUpSteps = ReturnType<typeof useSignUpSteps>;
