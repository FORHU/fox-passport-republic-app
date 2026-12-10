import type { MetadataRoute } from "next";
import { indexingDisabled, siteUrl } from "@/shared/lib/seo";

export default function robots(): MetadataRoute.Robots {
  // A hidden build (dev/staging) blocks all crawling, and its pages also
  // answer noindex. No sitemap: it would point crawlers at production.
  if (indexingDisabled) {
    return { rules: { userAgent: "*", disallow: "/" } };
  }

  const baseUrl = siteUrl;

  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/event/",
          "/venues/",
          "/categories/",
          "/search",
          "/foxer/",
          "/republic",
        ],
        disallow: [
          "/admin/",
          "/creator-dashboard/",
          "/booking/",
          "/checkout/",
          "/messages/",
          "/notifications/",
          "/kyc/",
          "/api/",
          "/user/settings",
          "/scanner/",
          // A personal QR link: the code in it is the secret.
          "/u/",
          // Signed-in pages (proxy.ts redirects signed-out visitors anyway).
          // Public /foxer/<id> profiles stay allowed: the longest matching
          // rule wins, so these beat `Allow: /foxer/`.
          "/onboarding",
          "/progress",
          "/wishlists",
          "/reviews/",
          "/match/",
          "/mayor",
          "/host",
          "/venue-foxer",
          "/user/passport",
          "/user/*/connections",
          "/republic/saved",
          "/foxer/create-",
          "/foxer/apply",
          "/foxer/affiliations",
          "/foxer/marketplace-requests",
          "/foxer/resubmit/",
          "/auth/",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
