import { packageBillingLabel } from "@/shared/lib/packageBilling";
import { getPublicEventTemplateById } from "@/shared/lib/server/data";
import { heldVenue } from "./_hooks/packageContents";
import {
  formatSharePrice,
  loadPhoto,
  renderShareImage,
} from "@/shared/lib/og/shareImage";

export const alt = "A FoxPassport event";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function Image({
  params,
}: {
  params: Promise<{ eventId: string }>;
}) {
  const { eventId } = await params;
  const template = await getPublicEventTemplateById(eventId);
  if (!template) {
    return renderShareImage({ title: "Discover events and experiences near you" });
  }

  const first = template.images?.[0];
  const photo = await loadPhoto(typeof first === "string" ? first : first?.url);
  const place =
    heldVenue(template)?.name ||
    [template.targetCity, template.targetState].filter(Boolean).join(", ");
  const price = formatSharePrice(template.estimatedTotal);

  return renderShareImage({
    kicker: "Event",
    title: template.name || "Event",
    subtitle: [
      place,
      price && `${price} ${packageBillingLabel(template.billing)}`,
    ]
      .filter(Boolean)
      .join(" · "),
    photo,
  });
}
