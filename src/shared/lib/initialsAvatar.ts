/**
 * A picture with someone's initials, for people without a photo. Drawn here
 * rather than by an outside service, so their name never leaves the site
 * (app#648).
 */
export function initialsAvatar(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  const initials = picked
    .map((w) => (Array.from(w)[0] ?? "").toUpperCase())
    .join("")
    .replace(/[<>&]/g, "");
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" width="128" height="128" viewBox="0 0 64 64">' +
    '<rect width="64" height="64" fill="#ccff00"/>' +
    '<text x="32" y="33" fill="#000" font-family="sans-serif" font-size="26" text-anchor="middle" dominant-baseline="central">' +
    `${initials}</text></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
