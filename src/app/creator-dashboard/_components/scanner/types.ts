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

export interface ScanResult {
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
