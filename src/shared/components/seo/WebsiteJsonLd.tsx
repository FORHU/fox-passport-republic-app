import { assetUrl } from "@/shared/lib/assets";
import { siteUrl } from "@/shared/lib/seo";
import JsonLd from "./JsonLd";

export default function WebsiteJsonLd() {
  const baseUrl = siteUrl;

  const websiteSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        "@id": `${baseUrl}/#website`,
        url: baseUrl,
        name: "FoxPassport",
        description:
          "FoxPassport returns the power of Happiness & Experience to You",
      },
      {
        "@type": "Organization",
        "@id": `${baseUrl}/#organization`,
        name: "FoxPassport",
        url: baseUrl,
        logo: {
          "@type": "ImageObject",
          url: assetUrl("foxonlylogo.png", baseUrl),
        },
      },
    ],
  };

  return (
<JsonLd data={websiteSchema} />
  );
}
