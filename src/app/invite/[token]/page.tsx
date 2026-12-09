import type { Metadata } from "next";
import AuthFormView from "@/features/auth/components/AuthFormView";
import SignupForm from "@/features/auth/components/SignupForm";
import { AuthFormSlots } from "@/features/invitation/components/AuthFormSlots";
import { InvitationPageClient } from "@/features/invitation/components/InvitationPageClient";
import { answerFromQuery } from "@/features/invitation/lib/invitation";

/**
 * A guest's invitation link (app#456): `FRONTEND_URL/invite/<token>`, from
 * the email (api#570). Public, and never indexed: the link is private to one
 * guest. The email's buttons add `?answer=accepted|declined`, confirmed on
 * the page with one tap.
 */
export const metadata: Metadata = {
  title: "You're invited",
  description: "Your FoxPassport invitation.",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function InvitePage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ answer?: string | string[] }>;
}) {
  const { token } = await params;
  const { answer } = await searchParams;
  return (
    <AuthFormSlots signup={<SignupForm compact />} other={<AuthFormView />}>
      <InvitationPageClient
        token={token}
        presetAnswer={answerFromQuery(answer)}
      />
    </AuthFormSlots>
  );
}
