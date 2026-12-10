/**
 * Where an Event Foxer's package stands: each Supplier's answer and what
 * comes next (web parity with mobile#509, `package_standing.dart`). Read from
 * an event-template row of `GET /event-templates?ownerId=` or `/:id`, which
 * carry every line with its answer for the package's owner.
 *
 * A package is sent for review only once every required Supplier accepted
 * (api#469): Suppliers answer → Send for review → Admin review → Live.
 */

/** How long a Supplier has to answer; mirrors the API's `REQUEST_TTL_MS` (api#462), which it doesn't send. */
export const REQUEST_ANSWER_DAYS = 3;
const DAY_MS = 24 * 60 * 60 * 1000;

export type PackageLineKind = "venue" | "gear" | "service";

/** A line's answer; `secured` (booked) counts as accepted. `other` is a status this app doesn't know. */
export type LineAnswer =
  "accepted" | "waiting" | "declined" | "expired" | "other";

export type PackageStage =
  "building" | "ready" | "inReview" | "live" | "rejected" | "archived";

export interface PackageLine {
  /** The line's id, the context of a message to its Supplier. */
  id: string | null;
  name: string;
  kind: PackageLineKind;
  /** A required line has to be accepted before the package can be sent. */
  required: boolean;
  /** The listing's owner, to message them. */
  supplierId: string | null;
  answer: LineAnswer;
  declineReason: string | null;
  declineNote: string | null;
  /** When the Supplier was asked; null for a line that joined at once. */
  requestedAt: Date | null;
}

export interface PackageStanding {
  /** The template's `status`: draft, pending, published, rejected or archived. */
  status: string;
  rejectionReason: string | null;
  lines: PackageLine[];
}

type Row = Record<string, unknown>;

const isRow = (v: unknown): v is Row =>
  typeof v === "object" && v !== null && !Array.isArray(v);

const text = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : null;

function answerOf(status: unknown): LineAnswer {
  switch (status) {
    case "pending":
      return "waiting";
    case "accepted":
    case "secured":
      return "accepted";
    case "declined":
      return "declined";
    case "expired":
      return "expired";
    default:
      return "other";
  }
}

/**
 * A package line's answer, the one rule the Event Foxer's status page and the
 * Citizen's event page share (app#527). Only a matched line asks its Supplier
 * to join; any other (the Event Foxer's own listing, or a partner's) joined
 * at once.
 */
export function lineAnswer(line: {
  matched?: unknown;
  matchRequestStatus?: unknown;
}): LineAnswer {
  return line.matched === true ? answerOf(line.matchRequestStatus) : "accepted";
}

const LINE_KEYS: [string, string, string, PackageLineKind][] = [
  ["templateVenues", "venue", "mayorId", "venue"],
  ["templateAssets", "asset", "ownerId", "gear"],
  ["templateServices", "service", "ownerId", "service"],
];

/** The package's standing; null when [row] is not an event template. */
export function packageStandingFromTemplate(
  row: unknown,
): PackageStanding | null {
  if (!isRow(row)) return null;
  const lines: PackageLine[] = [];
  for (const [key, itemKey, ownerKey, kind] of LINE_KEYS) {
    const rows = row[key];
    if (!Array.isArray(rows)) continue;
    for (const line of rows) {
      if (!isRow(line)) continue;
      const item = isRow(line[itemKey]) ? (line[itemKey] as Row) : null;
      const invited = line.matched === true;
      const asked = invited ? text(line.requestedAt) : null;
      const requestedAt = asked ? new Date(asked) : null;
      lines.push({
        id: text(line.id),
        name: text(item?.name) ?? "",
        kind,
        required: line.isOptional !== true,
        supplierId: text(item?.[ownerKey]),
        answer: lineAnswer(line),
        declineReason: invited ? text(line.declineReason) : null,
        declineNote: invited ? text(line.declineNote) : null,
        requestedAt:
          requestedAt && !Number.isNaN(requestedAt.getTime())
            ? requestedAt
            : null,
      });
    }
  }
  return {
    status: text(row.status) ?? "draft",
    rejectionReason: text(row.rejectionReason),
    lines,
  };
}

const requiredLines = (p: PackageStanding) => p.lines.filter((l) => l.required);

/** Required lines whose Supplier hasn't answered yet. */
export const waitingLines = (p: PackageStanding) =>
  requiredLines(p).filter((l) => l.answer === "waiting");

/** Required lines declined or expired: the Event Foxer swaps or removes them. */
export const linesToSwap = (p: PackageStanding) =>
  requiredLines(p).filter(
    (l) => l.answer === "declined" || l.answer === "expired",
  );

export const requiredCount = (p: PackageStanding) => requiredLines(p).length;

export const acceptedCount = (p: PackageStanding) =>
  requiredLines(p).filter((l) => l.answer === "accepted").length;

/** Every required Supplier accepted, and there is at least one line. */
export const allAccepted = (p: PackageStanding) =>
  p.lines.length > 0 && requiredLines(p).every((l) => l.answer === "accepted");

export function packageStage(p: PackageStanding): PackageStage {
  switch (p.status) {
    case "published":
      return "live";
    case "pending":
      return "inReview";
    case "rejected":
      return "rejected";
    case "archived":
      return "archived";
    default:
      return allAccepted(p) ? "ready" : "building";
  }
}

/** Whether the Event Foxer has something to do or wait for: a draft with lines, or one with the admin. */
export function isWaiting(p: PackageStanding): boolean {
  const stage = packageStage(p);
  return (
    stage === "ready" ||
    stage === "inReview" ||
    (stage === "building" && p.lines.length > 0)
  );
}

/** Whole days a waiting line has left to answer (0 on its last day); null when not waiting or unknown. */
export function daysLeft(line: PackageLine, now: Date): number | null {
  if (line.answer !== "waiting" || !line.requestedAt) return null;
  const left =
    line.requestedAt.getTime() + REQUEST_ANSWER_DAYS * DAY_MS - now.getTime();
  return left <= 0 ? 0 : Math.floor(left / DAY_MS);
}

/** "2 days left to answer", "Last day to answer"; null when [days] is null. */
export function daysLeftText(days: number | null): string | null {
  if (days === null) return null;
  if (days === 0) return "Last day to answer";
  return days === 1 ? "1 day left to answer" : `${days} days left to answer`;
}

export type StatusTone = "danger" | "warning" | "success" | "muted";

/**
 * One line saying where a package stands, for the events list: "2 of 3
 * Suppliers agreed · 1 declined", "Sent · the admin is checking it". Red when
 * a required Supplier declined, amber when one expired or is still deciding.
 * Null when there is nothing to say (an archived package).
 */
export function packageStatusLine(
  p: PackageStanding,
): { text: string; tone: StatusTone } | null {
  switch (packageStage(p)) {
    case "building": {
      if (p.lines.length === 0) {
        return { text: "No Suppliers added yet", tone: "muted" };
      }
      const required = requiredLines(p);
      const declined = required.filter((l) => l.answer === "declined").length;
      const expired = required.filter((l) => l.answer === "expired").length;
      const waiting = waitingLines(p).length;
      const parts = [
        `${acceptedCount(p)} of ${requiredCount(p)} Suppliers agreed`,
        declined > 0 && `${declined} declined`,
        expired > 0 && `${expired} didn't answer`,
        waiting > 0 && `${waiting} waiting`,
      ].filter(Boolean);
      return {
        text: parts.join(" · "),
        tone:
          declined > 0 ? "danger" : expired + waiting > 0 ? "warning" : "muted",
      };
    }
    case "ready":
      return {
        text: "Every Supplier agreed · ready to send for review",
        tone: "success",
      };
    case "inReview":
      return { text: "Sent · the admin is checking it", tone: "muted" };
    case "live": {
      const n = acceptedCount(p);
      return {
        text:
          n === 0
            ? "Live for guests"
            : `${n} Supplier${n === 1 ? "" : "s"} agreed · live for guests`,
        tone: "success",
      };
    }
    case "rejected":
      return {
        text: "Not approved · edit it and send it again",
        tone: "danger",
      };
    case "archived":
      return null;
  }
}

/** Tailwind text colour for a [StatusTone], as the dashboard's other notes use. */
export const STATUS_TONE_CLASS: Record<StatusTone, string> = {
  danger: "text-red-400",
  warning: "text-amber-400",
  success: "text-green-400",
  muted: "text-white/50",
};
