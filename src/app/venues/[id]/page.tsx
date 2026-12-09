
import type { Metadata } from "next";
import { getVenueById } from "@/shared/lib/server/data";
import { notFound } from "next/navigation";
import VenueDetailPageClient from "./_components/VenueDetailPageClient";
import PlaceJsonLd from "@/shared/components/seo/PlaceJsonLd";
import { toMetaDescription } from "@/shared/lib/seo";

interface VenueDetailPageProps {
  params: Promise<{ id: string }>;
}

export async function generateMetadata({
  params,
}: VenueDetailPageProps): Promise<Metadata> {
  const { id } = await params;
  const venue = await getVenueById(id);

  if (!venue) {
    return {
      title: "Venue Not Found",
      robots: { index: false, follow: false },
    };
  }

  const name = venue.title || venue.name || "Venue";
  const city = venue.city ? ` in ${venue.city}` : "";
  const title = `${name}${city}`;
  const description =
    toMetaDescription(venue.description) ||
    `Book ${name} on FoxPassport. Perfect for curated experiences, private gatherings, and events.`;

  // The share image is ./opengraph-image.tsx (and twitter-image.tsx).
  return {
    title,
    description,
    alternates: {
      canonical: `/venues/${id}`,
    },
    openGraph: {
      title,
      description,
      url: `/venues/${id}`,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function VenueDetailPage({
  params,
}: VenueDetailPageProps) {
  const { id } = await params;
  const venue = await getVenueById(id);

  if (!venue) {
    notFound();
  }

  const host = venue.host ?? { name: "Venue Foxer", avatar: "", bio: "" };

  return (
    <>
      <PlaceJsonLd venue={venue} />
      <VenueDetailPageClient venue={venue} host={host} />
    </>
  );
}
