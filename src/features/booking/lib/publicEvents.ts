/**
 * Whether citizens can choose to make a booked event public (mobile#561).
 * Off until the team agrees to public events. Turn it on only where the API
 * has `PUBLIC_EVENTS=true`: a public booking is paid only once the venue
 * owner agrees, and the API asks the owner only while its setting is on.
 * Read at build time.
 */
export const publicEventsOn = () =>
  process.env.NEXT_PUBLIC_PUBLIC_EVENTS === "true";
