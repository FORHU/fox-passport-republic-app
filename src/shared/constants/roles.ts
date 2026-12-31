/**
 * The two role vocabularies, and the difference between them.
 *
 * `SystemRole` is the administrative axis: exactly one per user, and what the
 * admin console is gated on. `RoleType` is the supply side: a user may hold
 * several, and it is how someone becomes able to list a venue or build an event.
 *
 * Names only, for the same reason as `permissions.ts` — what either role *may
 * do* is the API's grant table, and this app is told the resulting permissions
 * rather than working them out. Nothing here should ever grow a
 * role-to-permission map.
 */

export const SYSTEM_ROLES = ["user", "admin_secretary", "admin"] as const;
export type SystemRole = (typeof SYSTEM_ROLES)[number];

export const ROLE_TYPES = [
  "venueFoxer",
  "eventFoxer",
  "providerFoxer",
  "investor",
] as const;
export type RoleType = (typeof ROLE_TYPES)[number];

/**
 * The five supply-side roles — everything except `investor`, which applies and
 * is approved but has nothing to manage.
 *
 * This list was written out by hand in five components, once as `VENUE_ROLES`,
 * once as `FOXER_ROLES`, and once inline. Five copies of one fact is five
 * chances for the day a sixth role appears.
 */
export const FOXER_ROLES: readonly RoleType[] = [
  "venueFoxer",
  "eventFoxer",
  "providerFoxer",
];

/**
 * True when this one role is a supply-side role.
 *
 * Takes a plain `string` because role names arrive from API payloads and
 * cookies, where they are untyped. Callers filtering such a list would
 * otherwise have to cast at every site.
 */
export function isFoxerRole(role: string): boolean {
  return (FOXER_ROLES as readonly string[]).includes(role);
}

/** True when the user holds any supply-side role. */
export function isFoxer(
  roleType: readonly string[] | null | undefined,
): boolean {
  return (roleType ?? []).some(isFoxerRole);
}

/**
 * Display label + accent color for each role badge, shared by every place
 * that renders a citizen's roles (profile card, passport page, sidebar) so
 * "Event Foxer" reads as the same pill everywhere. Every role is the same
 * neutral grey: roles are told apart by their label, not by colour (the
 * colour system keeps lime for actions and periwinkle as its one accent).
 */
export const ROLE_BADGE: Record<RoleType, { label: string; color: string }> = {
  venueFoxer: { label: "Venue Foxer", color: "#A9AFBB" },
  eventFoxer: { label: "Event Foxer", color: "#A9AFBB" },
  providerFoxer: { label: "Provider Foxer", color: "#A9AFBB" },
  investor: { label: "Partner Foxer", color: "#A9AFBB" },
};

/**
 * Text colour for a fill: black or white, whichever reads better on `#rrggbb`.
 * Any other colour is a theme variable, pale in dark mode and deep in light
 * mode, so its text is `--color-black`, which turns light in light mode.
 */
export function inkOnFill(fill: string): string {
  if (!/^#[0-9a-f]{6}$/i.test(fill)) return "var(--color-black)";
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(fill.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const luminance = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  // Where black and white have the same contrast.
  return luminance < 0.179 ? "#fff" : "#000";
}

/**
 * A role (or status) colour for use as text. The hues are bright enough on dark but too
 * pale on white (#C4E85A is about 2:1), so light mode mixes in ink
 * (`--hue-ink-mix` in globals.css) to reach AA; dark mode gets the hue as is.
 * Fills and borders keep the plain colour.
 */
export function roleTextColor(color: string): string {
  return `color-mix(in srgb, ${color}, #15171C var(--hue-ink-mix, 0%))`;
}
