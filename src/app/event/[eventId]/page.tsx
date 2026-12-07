import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getPublicEventTemplateById } from "@/shared/lib/server/data";
import { EventDetailClient } from "./EventDetailClient";
import EventJsonLd from "@/shared/components/seo/EventJsonLd";
import { toMetaDescription } from "@/shared/lib/seo";

interface EventPageProps {
  params: Promise<{ eventId: string }>;
}

export async function generateMetadata({
  params,
}: EventPageProps): Promise<Metadata> {
  const { eventId } = await params;
  const template = await getPublicEventTemplateById(eventId);

  if (!template) {
    return {
      title: "Event Not Found",
      robots: { index: false, follow: false },
    };
  }

  const title = template.name || "Event";
  const description =
    toMetaDescription(template.description) ||
    "Discover curated events and experiences on FoxPassport.";

  // The share image is ./opengraph-image.tsx (and twitter-image.tsx).
  return {
    title,
    description,
    alternates: {
      canonical: `/event/${eventId}`,
    },
    openGraph: {
      title,
      description,
      url: `/event/${eventId}`,
      type: "website",
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
    },
  };
}

export default async function EventDetailsPage({ params }: EventPageProps) {
  const { eventId } = await params;
  const template = await getPublicEventTemplateById(eventId);

  if (!template) {
    notFound();
  }

  return (
    <>
      <EventJsonLd event={{ ...template, id: eventId }} />
      <EventDetailClient initialTemplate={template} />
    </>
  );
}
