import { appleAppSiteAssociation } from "@/features/app-links/app-links";

// Read on each request, so setting the variable needs no rebuild.
export const dynamic = "force-dynamic";

export function GET() {
  const body = appleAppSiteAssociation(process.env.APPLE_TEAM_ID);
  if (!body) return new Response(null, { status: 404 });
  return Response.json(body);
}
