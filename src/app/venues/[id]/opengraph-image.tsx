import { getVenueById } from "@/shared/lib/server/data";
import { assetUrl } from "@/shared/lib/assets";
import { loadPhoto, renderShareImage } from "@/shared/lib/og/shareImage";

export const alt = "A venue on FoxPassport";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const venue = await getVenueById(id);
  if (!venue) {
    return renderShareImage({ title: "Discover events and experiences near you" });
  }

  // getVenueById fills a venue without photos with the site's hero image;
  // that one gets the branded card instead.
  const first: string | undefined = venue.images?.[0];
  const photo =
    first && first !== assetUrl("herobackground.jpg")
      ? await loadPhoto(first)
      : null;
  const capacity = Number(venue.capacity);

  return renderShareImage({
    kicker: "Venue",
    title: venue.title || "Venue",
    subtitle: [
      venue.location,
      capacity > 0 ? `Up to ${capacity} guests` : "",
    ]
      .filter(Boolean)
      .join(" · "),
    photo,
  });
}
