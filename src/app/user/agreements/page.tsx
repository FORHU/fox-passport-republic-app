import { requireAuth } from "@/shared/lib/server/auth";
import { FoxerAgreements } from "@/features/agreements/FoxerAgreements";

export const dynamic = "force-dynamic";

export default async function AgreementsPage() {
  await requireAuth();
  return <FoxerAgreements />;
}
