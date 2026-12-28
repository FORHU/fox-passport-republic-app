import type {
  AgreementRole,
  AgreementRow,
  AgreementStatus,
  TermDefinition,
  TermType,
} from "@/shared/api/agreements";
import { ROLE_BADGE } from "@/shared/constants/roles";

/** Every agreement query starts with this, so one action refreshes them all. */
export const AGREEMENTS_KEY = ["admin", "agreements"] as const;

export const agreementHref = (id: string) =>
  `/admin/agreements?agreement=${encodeURIComponent(id)}`;

export const roleName = (role: AgreementRole) => ROLE_BADGE[role].label;

export const STATUS: Record<AgreementStatus, { label: string; style: string }> =
  {
    draft: {
      label: "Draft",
      style: "bg-white/5 text-white/60 border-white/10",
    },
    awaiting_acceptance: {
      label: "Not accepted yet",
      style: "bg-yellow-500/10 text-yellow-300 border-yellow-500/20",
    },
    awaiting_countersignature: {
      label: "Waiting for countersignature",
      style: "bg-accent/10 text-accent border-accent/20",
    },
    active: {
      label: "Active",
      style: "bg-green-500/10 text-green-400 border-green-500/20",
    },
    expired: {
      label: "Expired",
      style: "bg-white/5 text-white/60 border-white/10",
    },
    terminated: {
      label: "Terminated",
      style: "bg-red-500/10 text-red-300 border-red-500/20",
    },
    superseded: {
      label: "Replaced",
      style: "bg-white/5 text-white/60 border-white/10",
    },
    declined: {
      label: "Declined",
      style: "bg-red-500/10 text-red-300 border-red-500/20",
    },
    withdrawn: {
      label: "Withdrawn",
      style: "bg-white/5 text-white/60 border-white/10",
    },
  };

/** Still to be signed, so the signing deadline matters. */
export const isWaiting = (status: AgreementStatus) =>
  status === "awaiting_acceptance" || status === "awaiting_countersignature";

/** What happened, for the history; the others read well as they are. */
export const eventLabel = (to: AgreementStatus) =>
  ({
    draft: "Prepared",
    awaiting_acceptance: "Sent for acceptance",
    awaiting_countersignature: "Accepted by the Foxer",
    active: "Countersigned, now active",
  })[to as string] ?? STATUS[to].label;

export const TERM_TYPE_LABEL: Record<TermType, string> = {
  percentage: "Percentage",
  money: "Amount",
  integer: "Whole number",
  date: "Date",
  text: "Text",
};

export const KIND_LABEL: Record<AgreementRow["kind"], string> = {
  original: "Original",
  amendment: "Amendment",
  renewal: "Renewal",
};

// FoxPassport's agreements run on Philippine dates, wherever the admin is.
const TIME_ZONE = "Asia/Manila";
export const dateLabel = (value: string) =>
  new Date(value).toLocaleDateString("en-PH", {
    dateStyle: "medium",
    timeZone: TIME_ZONE,
  });
export const dateTimeLabel = (value: string) =>
  new Date(value).toLocaleString("en-PH", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: TIME_ZONE,
  });

/** An agreement starts as its first day begins, and ends as its last day does. */
export const startOfDay = (day: string) => `${day}T00:00:00.000+08:00`;
export const endOfDay = (day: string) => `${day}T23:59:59.999+08:00`;

export function termValue(
  { type }: TermDefinition,
  value: string | number | undefined,
): string {
  if (value === undefined || value === "") return "Not set";
  return type === "percentage" ? `${value}%` : String(value);
}
