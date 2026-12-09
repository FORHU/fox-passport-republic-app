import type {
  EventCategory,
  InvitationAnswer,
} from "@/features/invitation/types/invitation.types";

/** FoxPassport is a Philippine product: event times read in Manila time. */
const TZ = "Asia/Manila";

export const formatDay = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", {
    timeZone: TZ,
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });

/** "11 DEC", for the stamp. */
export const formatStampDay = (iso: string) =>
  new Date(iso)
    .toLocaleDateString("en-GB", {
      timeZone: TZ,
      day: "numeric",
      month: "short",
    })
    .toUpperCase();

export const formatTime = (iso: string) =>
  new Date(iso).toLocaleTimeString("en-US", {
    timeZone: TZ,
    hour: "numeric",
    minute: "2-digit",
  });

/**
 * The no-photo band for each category, as in the email (api#570): the
 * colour says the kind of event. Bands differ in lightness too.
 */
export const CATEGORY_BAND: Record<
  EventCategory,
  { color: string; label: string }
> = {
  corporate: { color: "#9AA8FF", label: "Corporate" },
  birthday: { color: "#FFB547", label: "Birthday" },
  wedding: { color: "#F3C6CF", label: "Wedding" },
  social: { color: "#C4E85A", label: "Social" },
  other: { color: "#D9DCE4", label: "Event" },
};

/**
 * The answer the email's button chose (`?answer=accepted|declined`), to be
 * confirmed with one tap. Never applied on its own: link scanners open
 * every link in an inbox.
 */
export function answerFromQuery(
  value: string | string[] | undefined,
): InvitationAnswer | null {
  const v = Array.isArray(value) ? value[0] : value;
  return v === "accepted" || v === "declined" ? v : null;
}

/**
 * Runs `run` once the page is really being looked at: on screen and its
 * window focused (decided 2026-12-04 for the email's answer, which plays
 * without a tap). Link scanners that open every link in an inbox, even
 * ones running JavaScript, rarely focus a window. Waits for focus, a tap,
 * or the tab becoming visible; returns a cleanup.
 */
export function whenWatched(run: () => void): () => void {
  const watched = () =>
    document.visibilityState === "visible" && document.hasFocus();
  if (watched()) {
    run();
    return () => {};
  }
  let done = false;
  const check = () => {
    if (done || !watched()) return;
    done = true;
    stop();
    run();
  };
  const stop = () => {
    window.removeEventListener("focus", check);
    window.removeEventListener("pointerdown", check);
    document.removeEventListener("visibilitychange", check);
  };
  window.addEventListener("focus", check);
  window.addEventListener("pointerdown", check);
  document.addEventListener("visibilitychange", check);
  return stop;
}
