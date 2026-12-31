import { renderShareImage } from "@/shared/lib/og/shareImage";
import { DEFAULT_SHARE_IMAGE } from "@/shared/lib/seo";

// The site's default link preview: every page without its own image uses it.
export const alt = DEFAULT_SHARE_IMAGE.alt;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function Image() {
  return renderShareImage({
    title: "Discover events and experiences near you",
    subtitle: "The venue, the gear and the crew for any event, in one booking.",
  });
}
