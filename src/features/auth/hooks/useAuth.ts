"use client";

import { useMutation } from "@tanstack/react-query";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import api from "@/shared/lib/axios";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { LoginFormData } from "@/shared/lib/schema";
import { LoginResponse } from "@/shared/auth/types";
import { canAccessAdmin } from "@/shared/lib/permissions";
import { takeReturnTo } from "@/shared/auth/returnTo";
import { getLandingPath } from "@/shared/lib/dashboard-path";
import { refreshSession } from "@/shared/auth/session-api";
import { ACCOUNT_SETUP_PATH } from "@/features/auth/api/accountSetup";

// These used to go through a private axios instance pointed straight at
// `config.apiUrl` - the one place the browser talked to the API directly, and
// the one that establishes the session. They share the proxy client with every
// other request now, so there is a single browser-facing auth boundary.
//
// `withCredentials` went with it: /api/proxy is same-origin, so cookies ride
// along without being asked to.

import { authClient } from "@/shared/auth/auth-client";

// --- REAL API FUNCTIONS ---
//
// Every flow goes through Better Auth (docs/BETTER-AUTH-CONSOLIDATION.md in the
// API repo). Its errors are rethrown in the axios shape the hooks below read
// (`error.response.status` / `.data.message`), so their messages still show.

interface AuthClientError {
  status?: number;
  message?: string;
}

function fail(error: AuthClientError, fallback: string): never {
  throw Object.assign(new Error(error.message || fallback), {
    response: { status: error.status, data: { message: error.message } },
  });
}

/** What the hooks read on success; Better Auth returns no message of ours. */
const DONE: { message?: string } = {};

const realLogin = async (data: LoginFormData): Promise<LoginResponse> => {
  const result = await authClient.signIn.email({
    email: data.email,
    password: data.password,
  });
  if (result.error || !result.data) {
    fail(result.error ?? {}, "Login Failed. Please check your credentials.");
  }

  const user = ((result.data as any)?.user || {}) as Record<string, any>;
  const token = (result.data as any)?.session?.token || "";
  // Better Auth's user has no `permissions`, and every client-side gate
  // (the admin console included) reads them - so take them from /profile
  // now rather than showing "Permission Denied" until the next poll.
  try {
    const { data: profile } = await api.get("/profile");
    const permissions = (profile?.data ?? profile)?.permissions;
    if (Array.isArray(permissions)) user.permissions = permissions;
  } catch {
    // Login still succeeds; the profile poll fills them in later.
  }
  return {
    accessToken: token,
    refreshToken: token,
    user: {
      id: user.id,
      email: user.email,
      name: user.name,
      username: user.username || "",
      systemRole: user.systemRole || "user",
      roleType: user.roleType || [],
      isEmailVerified: user.emailVerified ?? false,
      ...user,
    },
  };
};

const realForgotPassword = async (email: string) => {
  const result = await authClient.emailOtp.requestPasswordReset({ email });
  if (result.error) fail(result.error, "Could not send a reset code.");
  return DONE;
};

const realResetPassword = async (data: {
  email: string;
  otpCode: string;
  newPassword: string;
}) => {
  const result = await authClient.emailOtp.resetPassword({
    email: data.email,
    otp: data.otpCode,
    password: data.newPassword,
  });
  if (result.error) fail(result.error, "Could not reset the password.");
  return DONE;
};

const realVerifyEmail = async (data: { email: string; otpCode: string }) => {
  const result = await authClient.emailOtp.verifyEmail({
    email: data.email,
    otp: data.otpCode,
  });
  if (result.error) fail(result.error, "Invalid or expired code.");
  return DONE;
};

const realResendOtp = async (email: string) => {
  const result = await authClient.emailOtp.sendVerificationOtp({
    email,
    type: "email-verification",
  });
  if (result.error) fail(result.error, "Could not send a new code.");
  return DONE;
};

// --- SIGN-UP (api#817) ---
// The API's sign-up confirms the email before the password: start mails a
// code, verify-email trades it for a one-time token, complete creates the
// account (email verified, no username yet) and sets the session cookie.

async function signUpCall<T>(
  path: string,
  body: Record<string, unknown>,
  fallback: string,
): Promise<T> {
  const result = await authClient.$fetch<T>(path, { method: "POST", body });
  if (result.error || !result.data) fail(result.error ?? {}, fallback);
  return result.data;
}

export const startSignUp = (email: string) =>
  signUpCall<{ success: boolean }>(
    "/sign-up/start",
    { email },
    "Could not send a code.",
  );

export const verifySignUpEmail = async (data: {
  email: string;
  otpCode: string;
}) =>
  (
    await signUpCall<{ token: string }>(
      "/sign-up/verify-email",
      { email: data.email, otp: data.otpCode },
      "Invalid or expired code.",
    )
  ).token;

export interface CompleteSignUpInput {
  email: string;
  token: string;
  firstName: string;
  middleName?: string;
  lastName: string;
  password: string;
}

export const completeSignUp = (data: CompleteSignUpInput) =>
  signUpCall<{ token: string }>(
    "/sign-up/complete",
    {
      email: data.email,
      token: data.token,
      firstName: data.firstName,
      ...(data.middleName ? { middleName: data.middleName } : {}),
      lastName: data.lastName,
      password: data.password,
    },
    "Failed to create account",
  );

// --- HOOKS ---

export const useLogin = () => {
  const router = useRouter();
  const { login, close, setView, setPendingVerificationEmail } =
    useAuthStore();

  return useMutation({
    mutationFn: realLogin,
    onSuccess: async (data) => {
      // No cookie write here any more. The API sets them on its own login
      // response and the proxy relays those headers, so they are committed by
      // the browser before this callback runs at all.
      //
      // The ordering this replaces was load-bearing and worth remembering:
      // `login(data)` flips `isAuthenticated` synchronously, and everything
      // gated on that fires immediately. When the cookies were written by a
      // separate Server Action afterwards, those requests could reach the proxy
      // before the Set-Cookie was committed - the proxy forwarded them
      // unauthenticated, the API answered 401, and the interceptor read that as
      // an expired session and signed the user out seconds after signing in.

      // Save user to store
      login(data);

      toast.success("Welcome back!");

      // Close modal and redirect based on role
      close();
      if (canAccessAdmin(data.user)) {
        // Admins skip onboarding, but a remembered return path still wins, as
        // it does for them through Google and Facebook sign-in. The landing
        // fallback for an admin is /admin.
        router.push(takeReturnTo(getLandingPath(data.user)));
      } else if (
        typeof window !== "undefined" &&
        localStorage.getItem("fp_new_user")
      ) {
        localStorage.removeItem("fp_new_user");
        router.push("/onboarding");
      } else {
        router.push(takeReturnTo(getLandingPath(data.user)));
      }
    },
    onError: (error: any, variables) => {
      console.error("Login failed", {
        status: error.response?.status ?? "unknown",
      });
      if (error.response?.status === 403) {
        setPendingVerificationEmail(variables.email);
        setView("verify-email");
        toast.error("Please verify your email before logging in.");
        return;
      }
      const msg =
        error.response?.data?.message ||
        "Login Failed. Please check your credentials.";
      toast.error(msg);
    },
  });
};

const errorMessage = (error: any, fallback: string): string =>
  error?.response?.data?.message || fallback;

/** Sign-up step 1, and Resend: mails a code. No account exists yet. */
export const useStartSignUp = () =>
  useMutation({
    mutationFn: startSignUp,
    onError: (error: any) =>
      toast.error(errorMessage(error, "Could not send a code. Try again.")),
  });

/** Sign-up step 2: the code, for the token step 3 takes. */
export const useVerifySignUpEmail = () =>
  useMutation({
    mutationFn: verifySignUpEmail,
    onError: (error: any) =>
      toast.error(
        errorMessage(error, "Verification failed. Please check your code."),
      ),
  });

/**
 * Sign-up step 3: creates the account and signs in. It has no username yet,
 * so it goes to /account-setup, then on to onboarding, as a first Google
 * sign-in does.
 */
export const useCompleteSignUp = () => {
  const router = useRouter();
  const { login, close } = useAuthStore();

  return useMutation({
    mutationFn: async (data: CompleteSignUpInput) => {
      await completeSignUp(data);
      // The session cookie is set; /profile says what is still missing.
      const user = await refreshSession();
      if (!user) throw new Error("Your account was created. Please log in.");
      return user;
    },
    onSuccess: (user) => {
      login({ user });
      close();
      toast.success("Account created! Now pick a username.");
      localStorage.setItem("fp_new_user", "1");
      router.replace(
        user.needsCredentialSetup
          ? `${ACCOUNT_SETUP_PATH}?then=onboarding`
          : "/onboarding",
      );
    },
    onError: (error: any) =>
      toast.error(errorMessage(error, "Signup Failed. Please try again.")),
  });
};

/** The API's 404 message when no account has this email (app#257). */
export const NO_ACCOUNT_MESSAGE =
  "No account found with this email. Please double-check your email and try again.";

/** What the code screen says too, so the toast and the screen agree. */
export const resetCodeSentMessage = (email: string) =>
  `We sent a 6-digit code to ${email}.`;

/**
 * The toast's text for a failed reset request. The forgot-password forms show
 * the same string beside the email field.
 */
export const forgotPasswordErrorMessage = (error: any): string =>
  error?.response?.data?.message ||
  (error?.response?.status === 404
    ? NO_ACCOUNT_MESSAGE
    : "Failed to send reset code. Please try again.");

export const useForgotPassword = () => {
  return useMutation({
    mutationFn: realForgotPassword,
    // The API checks the account first: success means a code was sent.
    onSuccess: (_data, email) => {
      toast.success(resetCodeSentMessage(email));
    },
    onError: (error: any) => {
      toast.error(forgotPasswordErrorMessage(error));
    },
  });
};

export const useResetPassword = () => {
  const { toggleView } = useAuthStore();

  return useMutation({
    mutationFn: realResetPassword,
    onSuccess: (data) => {
      toast.success(
        data.message || "Password reset successfully! You can now log in.",
      );
      toggleView(); // switch back to login view
    },
    onError: (error: any) => {
      const msg =
        error.response?.data?.message ||
        "Failed to reset password. Please try again.";
      toast.error(msg);
    },
  });
};

export const useVerifyEmail = () => {
  return useMutation({
    mutationFn: realVerifyEmail,
    onSuccess: (data) => {
      toast.success(data.message || "Email verified successfully!");
    },
    onError: (error: any) => {
      const msg =
        error.response?.data?.message ||
        "Verification failed. Please check your code.";
      toast.error(msg);
    },
  });
};

export const useResendOtp = () => {
  return useMutation({
    mutationFn: realResendOtp,
    onSuccess: (data) => {
      toast.success(data.message || "A new code has been sent to your email.");
    },
    onError: (error: any) => {
      const msg =
        error.response?.data?.message ||
        "Failed to resend code. Please try again.";
      toast.error(msg);
    },
  });
};

export { useLogout } from "@/shared/auth/useLogout";
