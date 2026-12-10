import type { Metadata } from "next";
import { lookupPersonalCode } from "@/features/personal-qr/api/lookupPersonalCode";
import { PersonalQrCard } from "@/features/personal-qr/components/PersonalQrCard";

/**
 * A citizen's personal QR link (app#510): `FRONTEND_URL/u/<code>`, what an
 * ordinary phone camera opens (api#605). Public, needs no sign-in, and never
 * indexed or shared on: the code is the secret, so it stays out of search
 * results and out of the Referer header. Replacing the QR makes the old link
 * answer "isn't valid" at once, so the page is never cached.
 */
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "FoxPassport",
  robots: { index: false, follow: false },
  referrer: "no-referrer",
};

export default async function PersonalQrPage({
  params,
}: {
  params: Promise<{ code: string }>;
}) {
  const { code } = await params;
  return <PersonalQrCard lookup={await lookupPersonalCode(code)} />;
}
