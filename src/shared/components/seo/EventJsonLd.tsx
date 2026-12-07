import { assetUrl } from "@/shared/lib/assets";
import { siteUrl } from "@/shared/lib/seo";
import JsonLd from "./JsonLd";

interface EventJsonLdProps {
  event: {
    id: string;
    name?: string;
    description?: string;
    images?: Array<{ url: string } | string>;
    /** What the page shows as the price (API estimate, fee included). */
    estimatedTotal?: number;
    maxAttendees?: number | null;
    currentAttendees?: number;
    creator?: {
      id?: string;
      name?: string;
      avatar?: string;
      isOrganization?: boolean;
    };
    owner?: {
      id?: string;
      name?: string;
      avatar?: string;
      isOrganization?: boolean;
    };
  };
}

/**
 * Structured data for `/event/[eventId]`. That page is an event template: a
 * bookable package with no date of its own (dates live on each booking's
 * `Event`), so it is a schema.org `Product` with an `Offer`, never an `Event`.
 * `publicOpenAt` is when booking opens, not a start date. A Product without a
 * price is a Rich Results error, so an unpriced template emits nothing.
 */
export default function EventJsonLd({ event }: EventJsonLdProps) {
  if (!event?.id || !event?.name) return null;

  const price = Number(event.estimatedTotal);
  if (!Number.isFinite(price) || price <= 0) return null;

  const images = (event.images || [])
    .map((img) => (typeof img === "string" ? img : img?.url))
    .filter(Boolean);

  const eventUrl = `${siteUrl}/event/${event.id}`;
  const organizer = event.creator || event.owner;

  const soldOut =
    typeof event.maxAttendees === "number" &&
    event.maxAttendees > 0 &&
    (event.currentAttendees ?? 0) >= event.maxAttendees;

  const offer: Record<string, unknown> = {
    "@type": "Offer",
    url: eventUrl,
    price: String(price),
    priceCurrency: "PHP",
    availability: soldOut
      ? "https://schema.org/SoldOut"
      : "https://schema.org/InStock",
  };

  const productNode: Record<string, unknown> = {
    "@type": "Product",
    "@id": `${eventUrl}#product`,
    name: event.name,
    url: eventUrl,
    brand: { "@id": `${siteUrl}/#organization` },
    offers: offer,
  };

  if (event.description) {
    productNode.description = event.description;
  }

  if (images.length > 0) {
    productNode.image = images;
  }

  const graph: Record<string, unknown>[] = [
    {
      "@type": "Organization",
      "@id": `${siteUrl}/#organization`,
      name: "FoxPassport",
      url: siteUrl,
      logo: assetUrl("foxonlylogo.png", siteUrl),
    },
  ];

  if (organizer?.id && organizer?.name) {
    const organizerUrl = `${siteUrl}/foxer/${organizer.id}`;
    const isOrg = organizer.isOrganization ?? false;
    offer.seller = { "@id": organizerUrl };
    graph.push({
      "@type": isOrg ? "Organization" : "Person",
      "@id": organizerUrl,
      name: organizer.name,
      url: organizerUrl,
      ...(organizer.avatar ? { image: organizer.avatar } : {}),
    });
  }

  graph.push(productNode);

  return <JsonLd data={{ "@context": "https://schema.org", "@graph": graph }} />;
}
