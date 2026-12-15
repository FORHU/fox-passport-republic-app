import { assetLinks } from "@/features/app-links/app-links";

// Read on each request, so setting the variable needs no rebuild.
export const dynamic = "force-dynamic";

export function GET() {
  const body = assetLinks(process.env.ANDROID_APP_SHA256_FINGERPRINTS);
  if (!body) return new Response(null, { status: 404 });
  return Response.json(body);
}
