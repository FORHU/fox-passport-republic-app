/**
 * A citizen's personal QR holds `<site>/u/<code>` (api#605), the code being
 * 16 random bytes in lowercase hex. The door scanner reads the code out of the
 * link; anything else (an old ticket QR, a perk QR, some other link) is not
 * one and is never sent to the API.
 */
const CODE = /^[a-f0-9]{32}$/;

/** The code in a scanned QR, or null when it isn't a personal QR link. */
export function personalCodeFromScan(scanned: string): string | null {
  let url: URL;
  try {
    url = new URL(scanned.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const segments = url.pathname.split("/").filter(Boolean);
  if (segments.length < 2 || segments[segments.length - 2] !== "u") {
    return null;
  }
  const code = segments[segments.length - 1];
  return CODE.test(code) ? code : null;
}

/** The API sends a photo as a full link, or as a key in the assets bucket. */
const ASSETS =
  "https://fox-passport-republic-assets.s3.ap-southeast-1.amazonaws.com";

export function personPhotoUrl(photo: string | null | undefined) {
  if (!photo) return null;
  if (photo.startsWith("https://") || photo.startsWith("http://")) return photo;
  return `${ASSETS}/${photo.replace(/^\/+/, "")}`;
}
