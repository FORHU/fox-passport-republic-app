export const dynamic = "force-dynamic";

import { studioAccessDenied } from "@/shared/lib/server/studioAccess";
import PackageStatusClient from "./_components/PackageStatusClient";

interface Props {
  params: Promise<{ id: string }>;
}

/** Where one of the Event Foxer's packages stands (mobile#509 parity). */
export default async function PackageStatusPage({ params }: Props) {
  const denied = await studioAccessDenied("event");
  if (denied) return denied;
  const { id } = await params;
  return <PackageStatusClient id={id} />;
}
