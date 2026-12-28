import api from "@/shared/lib/axios";
import type { RoleType } from "@/shared/constants/roles";

/** Foxer agreements with FoxPassport (api#942, api#943): the admin endpoints. */

/** The roles that sign an agreement; an Event Coordinator is a Provider. */
export const AGREEMENT_ROLES = [
  "eventFoxer",
  "venueFoxer",
  "providerFoxer",
  "investor",
] as const satisfies readonly RoleType[];
export type AgreementRole = (typeof AGREEMENT_ROLES)[number];

export const AGREEMENT_STATUSES = [
  "draft",
  "awaiting_acceptance",
  "awaiting_countersignature",
  "active",
  "expired",
  "terminated",
  "superseded",
  "declined",
  "withdrawn",
] as const;
export type AgreementStatus = (typeof AGREEMENT_STATUSES)[number];

export const TERM_TYPES = [
  "percentage",
  "money",
  "integer",
  "date",
  "text",
] as const;
export type TermType = (typeof TERM_TYPES)[number];

export interface Clause {
  key: string;
  heading: string;
  body: string;
}

export interface TermDefinition {
  key: string;
  label: string;
  type: TermType;
  required: boolean;
  /** For a date: the key of the date it must come after. */
  after?: string;
}

export interface TemplateContent {
  title: string;
  clauses: Clause[];
  termsDefinition: TermDefinition[];
}

export interface TemplateVersion extends TemplateContent {
  id: string;
  version: number;
  status: "draft" | "published" | "retired";
  updatedAt: string;
  publishedAt: string | null;
  template: { role: AgreementRole };
}

/** Money and percentages are decimal strings, never numbers. */
export type Terms = Record<string, string | number>;

export interface AgreementPerson {
  id: string;
  name: string;
  email: string;
  deletedAt: string | null;
}

export interface AgreementRow {
  id: string;
  userId: string;
  role: AgreementRole;
  kind: "original" | "amendment" | "renewal";
  status: AgreementStatus;
  effectiveAt: string;
  expiresAt: string | null;
  signBy: string | null;
  createdAt: string;
  person: AgreementPerson | null;
  templateVersion: { id: string; version: number; title: string };
}

export interface AgreementDetail extends Omit<AgreementRow, "templateVersion"> {
  reason?: string | null;
  contentHash: string | null;
  document: TemplateContent & {
    partyName: string | null;
    templateVersion: number;
    terms: Terms;
  };
  signatures: {
    id: string;
    signerName: string;
    capacity: "foxer" | "company_representative";
    contentHash: string;
    signedAt: string;
  }[];
  events: {
    id: string;
    fromStatus: AgreementStatus | null;
    toStatus: AgreementStatus;
    actorId: string | null;
    actorName: string | null;
    reason: string | null;
    createdAt: string;
  }[];
}

export interface AgreementPage {
  items: AgreementRow[];
  page: number;
  total: number;
  totalPages: number;
}

export interface PreparePayload {
  userId: string;
  role: AgreementRole;
  terms: Terms;
  effectiveAt: string;
  expiresAt: string | null;
}

/** What an admin can do to an agreement that exists. */
export type AgreementAction = "send" | "withdraw" | "countersign" | "terminate";

const BASE = "/admin/agreements";
const VERSIONS = `${BASE}/template-versions`;

export async function fetchTemplateVersions(): Promise<TemplateVersion[]> {
  return (await api.get(VERSIONS)).data.data ?? [];
}

/** Without content, the API starts from its standard draft (Event Foxer only). */
export async function createTemplateVersion(
  role: AgreementRole,
  content?: TemplateContent,
): Promise<TemplateVersion> {
  return (await api.post(VERSIONS, { role, ...content })).data.data;
}

export async function updateTemplateVersion(
  id: string,
  content: TemplateContent,
): Promise<TemplateVersion> {
  return (await api.patch(`${VERSIONS}/${id}`, content)).data.data;
}

export async function publishTemplateVersion(id: string): Promise<void> {
  await api.post(`${VERSIONS}/${id}/publish`);
}

export async function fetchAgreements(params: {
  page: number;
  limit: number;
  role?: AgreementRole;
  status?: AgreementStatus;
}): Promise<AgreementPage> {
  return (await api.get(BASE, { params })).data.data;
}

export async function fetchAgreement(id: string): Promise<AgreementDetail> {
  return (await api.get(`${BASE}/${encodeURIComponent(id)}`)).data.data;
}

export async function prepareAgreement(
  payload: PreparePayload,
): Promise<{ id: string }> {
  return (await api.post(BASE, payload)).data.data;
}

export async function actOnAgreement(
  id: string,
  action: AgreementAction,
  reason?: string,
): Promise<AgreementDetail> {
  return (await api.post(`${BASE}/${id}/${action}`, reason ? { reason } : {}))
    .data.data;
}

/** Agreement pages for the signed-in Foxer (api#942). */
export async function fetchMyAgreements(): Promise<AgreementRow[]> {
  const all: AgreementRow[] = [];
  let page = 1;
  let totalPages = 1;
  do {
    const result = (await api.get("/agreements", { params: { page, limit: 100 } })).data.data as AgreementPage;
    all.push(...result.items);
    totalPages = result.totalPages;
    page += 1;
  } while (page <= totalPages);
  return all;
}

export async function fetchMyAgreement(id: string): Promise<AgreementDetail> {
  return (await api.get(`/agreements/${encodeURIComponent(id)}`)).data.data;
}

export async function acceptMyAgreement(id: string, contentHash: string) {
  return (await api.post(`/agreements/${encodeURIComponent(id)}/accept`, { contentHash })).data.data as AgreementDetail;
}

export async function declineMyAgreement(id: string, reason?: string) {
  return (await api.post(`/agreements/${encodeURIComponent(id)}/decline`, reason ? { reason } : {})).data.data as AgreementDetail;
}
