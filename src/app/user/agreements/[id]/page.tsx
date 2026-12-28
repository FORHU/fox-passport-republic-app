import { requireAuth } from "@/shared/lib/server/auth";
import { FoxerAgreementDetail } from "@/features/agreements/FoxerAgreementDetail";

export const dynamic = "force-dynamic";

export default async function AgreementPage({ params }: { params: Promise<{ id: string }> }) {
  await requireAuth();
  const { id } = await params;
  return <FoxerAgreementDetail id={id} />;
}
