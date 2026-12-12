/**
 * A package's booking windows (api#675, app#538): Citizens with a verified
 * identity (`identityVerifiedAt`) book from `priorityOpenAt`, everyone from
 * `publicOpenAt`. Neither set: open to all, as before.
 *
 * Mirrors the API's rule (`booking-window.ts`) for display only. The API
 * decides every booking and refuses one that isn't open with its own message
 * (`BOOKING_NOT_OPEN`), so a stale page can never book early. The same rule
 * and wording are used by the mobile app (mobile#646).
 */

export interface BookingWindow {
  priorityOpenAt?: string | Date | null;
  publicOpenAt?: string | Date | null;
}

export type BookingOpening =
  | {
      open: true;
      /** Open only because the viewer is verified and the priority window is. */
      earlyAccess: boolean;
    }
  | {
      open: false;
      /** When booking opens for this viewer. */
      opensAt: Date;
      /** Citizens with a verified ID can already book. */
      verifiedCanBookNow: boolean;
    };

const toDate = (v: string | Date | null | undefined): Date | null => {
  if (v == null || v === "") return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

/** Whether this viewer can book now, and if not, from when. */
export function bookingOpening(
  window: BookingWindow,
  identityVerified: boolean,
  now: Date = new Date(),
): BookingOpening {
  const publicAt = toDate(window.publicOpenAt);
  // No public opening date, or it has passed: open to everyone.
  if (!publicAt || now >= publicAt) return { open: true, earlyAccess: false };

  const priorityAt = toDate(window.priorityOpenAt);
  if (priorityAt && identityVerified) {
    return now >= priorityAt
      ? { open: true, earlyAccess: true }
      : { open: false, opensAt: priorityAt, verifiedCanBookNow: false };
  }
  return {
    open: false,
    opensAt: publicAt,
    verifiedCanBookNow: Boolean(priorityAt && now >= priorityAt),
  };
}

/** A date and time in the viewer's own time zone, e.g. "Tue, Jun 1 · 6:00 PM". */
export function formatOpening(at: Date, locale?: string): string {
  const day = at.toLocaleDateString(locale, {
    weekday: "short",
    month: "short",
    day: "numeric",
  });
  const time = at.toLocaleTimeString(locale, {
    hour: "numeric",
    minute: "2-digit",
  });
  return `${day} · ${time}`;
}

/**
 * What the package page says about when booking opens for this viewer, or
 * null when there's nothing to say. Same wording as the mobile app.
 */
export function bookingOpeningNotice(
  window: BookingWindow,
  opening: BookingOpening,
  locale?: string,
): string | null {
  const publicAt = toDate(window.publicOpenAt);
  if (opening.open) {
    return opening.earlyAccess && publicAt
      ? `Your ID is verified, so you can book now. Booking opens for everyone on ${formatOpening(publicAt, locale)}.`
      : null;
  }
  const when = formatOpening(opening.opensAt, locale);
  if (opening.verifiedCanBookNow) {
    return `Citizens with a verified ID can book now. Booking opens for everyone on ${when}.`;
  }
  const priorityAt = toDate(window.priorityOpenAt);
  // Not verified, before the priority date: both dates, so they know
  // verifying their ID lets them book earlier.
  if (
    priorityAt &&
    publicAt &&
    opening.opensAt.getTime() === publicAt.getTime()
  ) {
    return `Booking opens on ${when}. Citizens with a verified ID can book from ${formatOpening(priorityAt, locale)}.`;
  }
  return `Booking opens for you on ${when}.`;
}

/**
 * Why a window can't be saved, or null when it can: the API's save rule
 * (`BOOKING_WINDOW_INVALID`), shown next to the fields before saving. The
 * API still checks it.
 */
export function bookingWindowProblem(window: BookingWindow): string | null {
  const priorityAt = toDate(window.priorityOpenAt);
  const publicAt = toDate(window.publicOpenAt);
  if (!priorityAt) return null;
  if (!publicAt) {
    return "A priority opening date needs a public opening date too.";
  }
  if (publicAt <= priorityAt) {
    return "The public opening date must be after the priority opening date.";
  }
  return null;
}

/** An ISO date as a `datetime-local` value in the viewer's time zone. */
export function toDateTimeLocal(iso: string | null | undefined): string {
  const d = toDate(iso);
  if (!d) return "";
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

/** A `datetime-local` value (viewer's time zone) as an ISO date in UTC, or null when empty. */
export function fromDateTimeLocal(value: string): string | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}
