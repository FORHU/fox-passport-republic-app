export type ScanState =
  | "idle"
  | "scanning"
  | "success"
  | "error"
  | "already_checked_in"
  // The person is on two events now: the door picks one.
  | "choose"
  // A guest who said no: stopped until they say yes (api#605).
  | "declined";

export type ModeTab = "camera" | "upload";

export interface EventChoice {
  eventId: string;
  eventName: string | null;
}

/** Why a scan didn't go through, so the screen can offer the right way on. */
export type ScanErrorKind =
  /** Not a readable FoxPassport personal QR (or not an image). */
  | "read"
  /** The camera couldn't start. */
  | "camera"
  /** The check-in never reached the API; the same code can be sent again. */
  | "network"
  /** The API answered and said no. */
  | "checkin";

export interface ScanResult {
  /** For `error`: what went wrong. */
  errorKind?: ScanErrorKind;
  /** Who was scanned, once the API has said. */
  personName?: string;
  personPhoto?: string | null;
  eventName?: string | null;
  message?: string;
  /** The booking that was checked in. */
  bookingId?: string;
  /** For `choose`: the events to pick from. */
  choices?: EventChoice[];
}
