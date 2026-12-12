/**
 * A citizen's personal code (api#605): 16 random bytes in lowercase hex.
 * Checked here as well as by the API, so a mistyped link never costs a call.
 */
const SHAPE = /^[a-f0-9]{32}$/;

export function isPersonalCode(code: string): boolean {
  return SHAPE.test(code);
}

/** The API sends the photo as a full link, or as a key in the assets bucket. */
const ASSETS =
  "https://fox-passport-republic-assets.s3.ap-southeast-1.amazonaws.com";

export function personalPhotoUrl(photo: string | null | undefined) {
  if (!photo) return null;
  if (photo.startsWith("https://") || photo.startsWith("http://")) return photo;
  return `${ASSETS}/${photo.replace(/^\/+/, "")}`;
}
