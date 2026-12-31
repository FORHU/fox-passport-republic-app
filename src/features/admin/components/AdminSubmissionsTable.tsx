"use client";

import { DialogPanel } from "@/shared/components/ui/DialogPanel";
import React, { useEffect, useState } from "react";
import api from "@/shared/lib/axios";
import { toast } from "sonner";
import {
  REJECTION_REASON_MAX,
  rejectionReasonError,
} from "@/shared/lib/rejectionReason";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  findFileById,
  useFreshDocumentLinks,
} from "../hooks/useFreshDocumentLinks";
import { Money } from "@/shared/components/ui/Money";
import {
  BASE_MAX_YEARS_OF_EXPERIENCE as BASE_MAX_YEARS,
  bracketLabel,
  experienceLabel,
} from "@/shared/lib/experienceBracket";

// `withdrawn`: the applicant took it back before a decision (api#367).
type RoleStatus =
  "pending" | "approved" | "rejected" | "revision_requested" | "withdrawn";

interface FileRecord {
  id: string;
  url: string;
  name: string;
  type: string;
}

interface ApplicationData {
  bio?: string;
  experience?: string | number;
  // More than 30 years as the applicant claimed it, with a CV (api#423). Kept
  // when an admin lowers `experience` to 30, so it can be restored.
  claimedExperience?: number | null;
  location?: string;
  validId1?: FileRecord | null;
  nbiFile?: FileRecord | null;
  tinIdFile?: FileRecord | null;
  birPermitFile?: FileRecord | null;
  selfieFile?: FileRecord | null;
  portfolioFile?: FileRecord | null;
  // Links to work hosted elsewhere: Event Foxer and Provider (app#371).
  portfolioUrls?: string[];
  backgroundClearanceFile?: FileRecord | null; // organizer only
  // investor fields — match InvestorApplication in the Prisma schema, not
  // the identity-verification shape every other role uses. An investor is
  // vetted on their declared capital and interests, not KYC documents.
  companyName?: string;
  investmentRange?: number | string;
  interests?: string[];
  proofOfFunds?: FileRecord | null;
  // Business and tax details: Venue Foxer and Provider (app#536).
  businessName?: string | null;
  contactNumber?: string | null;
  address?: string | null;
  description?: string | null;
  tinNumber?: string | null;
  tinCountry?: string | null;
  nbiClearanceIdNumber?: string | null;
  basedIn?: string | null;
  specializations?: string[];
}

// Text fields shown in Application Details when the application has them
// (app#536): admins see everything the applicant submitted.
const TEXT_FIELDS: { key: keyof ApplicationData; label: string }[] = [
  { key: "businessName", label: "Business Name" },
  { key: "contactNumber", label: "Contact Number" },
  { key: "address", label: "Address" },
  { key: "basedIn", label: "Based In" },
  { key: "tinNumber", label: "TIN Number" },
  { key: "tinCountry", label: "TIN Country" },
  { key: "nbiClearanceIdNumber", label: "NBI Clearance No." },
];

const filled = (v: unknown): v is string =>
  typeof v === "string" && v.trim() !== "";

// The document field keys admins can flag and applicants resubmit — must
// match DOCUMENT_FIELD_TO_DB_COLUMN in the API's role-request.service.ts.
const DOCUMENT_FIELDS: { key: keyof ApplicationData; label: string }[] = [
  { key: "validId1", label: "Primary Valid ID" },
  { key: "nbiFile", label: "NBI Clearance" },
  { key: "tinIdFile", label: "TIN ID / Certificate" },
  { key: "birPermitFile", label: "BIR 2303 / Permit" },
  { key: "selfieFile", label: "Verification Selfie" },
  { key: "portfolioFile", label: "Portfolio / Resume" },
  { key: "backgroundClearanceFile", label: "Background Clearance" },
];

interface RoleApplication {
  id: string;
  roleType: string;
  status: RoleStatus;
  createdAt: string;
  rejectionReason?: string;
  flaggedDocuments?: string[];
  revisionNote?: string;
  user: { id: string; name: string; email: string };
  venueFoxerApplication?: ApplicationData;
  eventFoxerApplication?: ApplicationData;
  providerFoxerApplication?: ApplicationData;
  investorApplication?: ApplicationData;
  organizerApplication?: ApplicationData;
}

const ROLE_LABELS: Record<string, string> = {
  eventFoxer: "Event Foxer",
  venueFoxer: "Venue Foxer",
  providerFoxer: "Provider Foxer",
  investor: "Investor",
  eventCoordinator: "Event Coordinator",
};

const STATUS_STYLES: Record<RoleStatus, string> = {
  pending: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
  approved: "bg-green-500/10 text-green-400 border-green-500/20",
  rejected: "bg-red-500/10 text-red-400 border-red-500/20",
  revision_requested: "bg-orange-500/10 text-orange-400 border-orange-500/20",
  withdrawn: "bg-white/5 text-white/50 border-white/10",
};

const STATUS_ICONS: Record<RoleStatus, string> = {
  pending: "hourglass_top",
  approved: "check_circle",
  rejected: "cancel",
  revision_requested: "flag",
  withdrawn: "undo",
};

const STATUS_LABELS: Record<RoleStatus, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  revision_requested: "Needs Revision",
  withdrawn: "Withdrawn",
};

/** How an admin settles a claim of more than 30 years (api#423). */
type ExperienceDecision = "base" | "claimed";

function getAppData(app: RoleApplication): ApplicationData | null {
  return (
    app.venueFoxerApplication ??
    app.eventFoxerApplication ??
    app.providerFoxerApplication ??
    app.investorApplication ??
    app.organizerApplication ??
    null
  );
}

const WORD_TYPES = [
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
];

const isPdfFile = (file: FileRecord) =>
  file.type === "application/pdf" || !!file.name?.endsWith(".pdf");
// A browser can't show a Word file, so it's offered as a download (app#371).
const isWordFile = (file: FileRecord) =>
  WORD_TYPES.includes(file.type) || /\.docx?$/i.test(file.name ?? "");

// Signed document links last 5 minutes; this lets the document views refresh
// them on demand instead of failing in a review left open (app#565).
const DocumentLinksContext = React.createContext<ReturnType<
  typeof useFreshDocumentLinks<RoleApplication[]>
> | null>(null);

/** Opens a link in a new tab, refreshed first when it may have expired. */
const openLink =
  (links: React.ContextType<typeof DocumentLinksContext>, file: FileRecord) =>
  (e: React.MouseEvent) => {
    if (!links) return;
    e.preventDefault();
    void links.openInNewTab(file.id, file.url);
  };

function DocPreview({
  label,
  file,
  flagged,
  onPreview,
}: {
  label: string;
  file?: FileRecord | null;
  flagged?: boolean;
  onPreview: (file: FileRecord, label: string) => void;
}) {
  const links = React.useContext(DocumentLinksContext);
  if (!file)
    return (
      <div className="space-y-1">
        <p className="text-[10px] text-white/30 uppercase tracking-wider">
          {label}
        </p>
        <div className="h-24 rounded-xl bg-white/5 border border-white/5 flex items-center justify-center">
          <span className="text-white/20 text-xs">Not provided</span>
        </div>
      </div>
    );

  const isPdf = isPdfFile(file);
  const isWord = isWordFile(file);
  const ringClass = flagged
    ? "border-red-500/60 ring-1 ring-red-500/40"
    : "border-white/10 group-hover:border-accent/40";

  return (
    <div className="space-y-1">
      <p className="text-[10px] uppercase tracking-wider flex items-center gap-1.5 text-white/30">
        {label}
        {flagged && (
          <span className="inline-flex items-center gap-0.5 text-red-400 normal-case tracking-normal font-bold">
            <span className="material-symbols-outlined text-[12px]">flag</span>
            Flagged
          </span>
        )}
      </p>
      {isWord ? (
        // A browser can't show a Word file: download it instead (app#371).
        <a
          href={file.url}
          download={file.name}
          target="_blank"
          rel="noopener noreferrer"
          onClick={openLink(links, file)}
          className={`w-full h-24 rounded-xl bg-white/5 border ${ringClass} flex flex-col items-center justify-center gap-2 hover:bg-white/10 transition group`}
        >
          <span className="material-symbols-outlined text-[32px] text-sky-400 group-hover:scale-110 transition-transform">
            description
          </span>
          <span className="text-[10px] text-white/40 group-hover:text-white/70 truncate max-w-[120px]">
            {file.name}
          </span>
          <span className="text-[10px] text-white/30">Download</span>
        </a>
      ) : isPdf ? (
        <button
          type="button"
          onClick={() => {
            links?.refreshIfStale();
            onPreview(file, label);
          }}
          className={`w-full h-24 rounded-xl bg-white/5 border ${ringClass} flex flex-col items-center justify-center gap-2 hover:bg-white/10 transition group`}
        >
          <span className="material-symbols-outlined text-[32px] text-red-400 group-hover:scale-110 transition-transform">
            picture_as_pdf
          </span>
          <span className="text-[10px] text-white/40 group-hover:text-white/70 truncate max-w-[120px]">
            {file.name}
          </span>
        </button>
      ) : (
        <button
          type="button"
          onClick={() => {
            links?.refreshIfStale();
            onPreview(file, label);
          }}
          className="block relative group w-full"
        >
          <img
            src={file.url}
            alt={label}
            onError={() => links?.refreshIfStale()}
            className={`h-24 w-full object-cover rounded-xl border ${ringClass} transition`}
          />
          <div className="absolute inset-0 rounded-xl bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
            <span className="material-symbols-outlined text-white text-[24px]">
              zoom_in
            </span>
          </div>
        </button>
      )}
    </div>
  );
}

/** An applicant's links to work hosted elsewhere, opened in a new tab. */
function PortfolioLinks({ urls }: { urls: string[] }) {
  return (
    <div className="space-y-1">
      <p className="text-[10px] text-white/30 uppercase tracking-wider">
        Portfolio Links
      </p>
      <ul className="space-y-1">
        {urls.map((url) => (
          <li key={url}>
            {/* Links saved before app#371 were never checked: only a web
                address becomes clickable, never a javascript: one. */}
            {/^https?:\/\//i.test(url) ? (
              <a
                href={url}
                target="_blank"
                rel="noopener noreferrer nofollow"
                className="text-xs text-accent hover:underline break-all"
              >
                {url}
              </a>
            ) : (
              <span className="text-xs text-white/50 break-all">{url}</span>
            )}
          </li>
        ))}
      </ul>
    </div>
  );
}

function FilePreviewModal({
  file,
  label,
  onClose,
}: {
  file: FileRecord;
  label: string;
  onClose: () => void;
}) {
  const isPdf = isPdfFile(file);
  const isWord = isWordFile(file);
  const links = React.useContext(DocumentLinksContext);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-1000 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4 sm:p-8"
      onClick={onClose}
    >
      <DialogPanel
        label="Document preview"
        onEscape={onClose}
        className="w-full h-full max-w-4xl bg-surface border border-white/10 rounded-2xl flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="p-4 border-b border-white/5 flex items-center justify-between gap-4 shrink-0">
          <div className="min-w-0">
            <p className="text-[10px] text-white/30 uppercase tracking-wider">
              {label}
            </p>
            <p className="text-white text-sm font-medium truncate">
              {file.name}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <a
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              onClick={openLink(links, file)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition"
              title="Open in new tab"
            >
              <span className="material-symbols-outlined text-[20px]">
                open_in_new
              </span>
            </a>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition"
            >
              <span className="material-symbols-outlined text-[20px]">
                close
              </span>
            </button>
          </div>
        </div>
        <div className="flex-1 min-h-0 bg-black/40">
          {isWord ? (
            // The "Open CV" button reaches here for a Word CV too.
            <div className="w-full h-full flex flex-col items-center justify-center gap-3 p-6 text-center">
              <span className="material-symbols-outlined text-[48px] text-sky-400">
                description
              </span>
              <p className="text-white/60 text-sm">
                Word documents can&apos;t be previewed in the browser.
              </p>
              <a
                href={file.url}
                download={file.name}
                target="_blank"
                rel="noopener noreferrer"
                onClick={openLink(links, file)}
                className="inline-flex items-center gap-2 rounded-xl bg-accent px-4 py-2 text-sm font-bold text-black hover:opacity-90 transition"
              >
                <span className="material-symbols-outlined text-[18px]">
                  download
                </span>
                Download {file.name}
              </a>
            </div>
          ) : isPdf ? (
            <iframe src={file.url} title={label} className="w-full h-full" />
          ) : (
            <img
              src={file.url}
              alt={label}
              onError={() => links?.refreshIfStale()}
              className="w-full h-full object-contain"
            />
          )}
        </div>
      </DialogPanel>
    </div>
  );
}

function ApplicationDetailDrawer({
  app,
  onClose,
  onApprove,
  onReject,
  onCantConfirmClaim,
  processing,
}: {
  app: RoleApplication;
  onClose: () => void;
  onApprove: (id: string, decision?: ExperienceDecision) => void;
  onReject: (app: RoleApplication) => void;
  onCantConfirmClaim: (app: RoleApplication) => void;
  processing: boolean;
}) {
  const data = getAppData(app);
  const claimed = data?.claimedExperience ?? null;
  const links = React.useContext(DocumentLinksContext);
  const [previewFile, setPreviewFile] = useState<{
    file: FileRecord;
    label: string;
  } | null>(null);

  useEffect(() => {
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-999 flex items-end sm:items-center justify-center sm:justify-end bg-black/70 backdrop-blur-sm"
      onClick={onClose}
    >
      <DialogPanel
        label="Application details"
        onEscape={onClose}
        className="w-full sm:w-[520px] sm:h-full bg-surface border-t sm:border-t-0 sm:border-l border-white/10 flex flex-col max-h-[90vh] sm:max-h-full overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="p-6 border-b border-white/5 flex items-start justify-between gap-4 shrink-0">
          <div>
            <p className="text-[10px] text-white/30 uppercase tracking-widest mb-1">
              Role Application
            </p>
            <h2 className="text-xl font-bold text-white">{app.user?.name}</h2>
            <p className="text-sm text-white/40">{app.user?.email}</p>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${STATUS_STYLES[app.status]}`}
            >
              <span className="material-symbols-outlined text-[13px]">
                {STATUS_ICONS[app.status]}
              </span>
              {STATUS_LABELS[app.status]}
            </span>
            <button
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-white/40 hover:text-white transition"
            >
              <span className="material-symbols-outlined text-[20px]">
                close
              </span>
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* Role & Date */}
          <div className="grid grid-cols-2 gap-4">
            <div className="bg-white/5 rounded-xl p-4">
              <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">
                Applied Role
              </p>
              <p className="text-white font-bold">
                {ROLE_LABELS[app.roleType] ?? app.roleType}
              </p>
            </div>
            <div className="bg-white/5 rounded-xl p-4">
              <p className="text-[10px] text-white/30 uppercase tracking-wider mb-1">
                Submitted
              </p>
              <p className="text-white font-bold">
                {new Date(app.createdAt).toLocaleDateString("en-US", {
                  month: "short",
                  day: "numeric",
                  year: "numeric",
                })}
              </p>
            </div>
          </div>

          {/* Application-specific fields */}
          {data && (
            <>
              {(data.bio ||
                data.experience ||
                data.location ||
                data.companyName ||
                data.investmentRange != null ||
                (data.interests && data.interests.length > 0) ||
                filled(data.description) ||
                !!data.specializations?.length ||
                TEXT_FIELDS.some(({ key }) => filled(data[key]))) && (
                <div className="space-y-3">
                  <p className="text-xs text-white/40 uppercase tracking-widest font-bold">
                    Application Details
                  </p>
                  <div className="bg-white/5 rounded-xl p-4 space-y-3">
                    {TEXT_FIELDS.map(({ key, label }) => {
                      const value = data[key];
                      return filled(value) ? (
                        <div
                          key={key}
                          className="flex justify-between items-center gap-4"
                        >
                          <span className="text-white/40 text-sm">{label}</span>
                          <span className="text-white text-sm font-medium text-right break-words">
                            {value}
                          </span>
                        </div>
                      ) : null;
                    })}
                    {!!data.specializations?.length && (
                      <div className="flex justify-between items-center gap-4">
                        <span className="text-white/40 text-sm">
                          Specializations
                        </span>
                        <span className="text-white text-sm font-medium text-right">
                          {data.specializations.join(", ")}
                        </span>
                      </div>
                    )}
                    {filled(data.description) && (
                      <div>
                        <span className="text-white/40 text-sm block mb-1">
                          Description
                        </span>
                        <p className="text-white/80 text-sm leading-relaxed bg-black/20 rounded-lg p-3">
                          {data.description}
                        </p>
                      </div>
                    )}
                    {data.location && (
                      <div className="flex justify-between items-center">
                        <span className="text-white/40 text-sm">Location</span>
                        <span className="text-white text-sm font-medium">
                          {data.location}
                        </span>
                      </div>
                    )}
                    {data.experience != null && data.experience !== "" && (
                      <div className="flex justify-between items-center">
                        <span className="text-white/40 text-sm">
                          Experience
                        </span>
                        <span className="text-white text-sm font-medium">
                          {experienceLabel(data.experience, claimed)} years
                        </span>
                      </div>
                    )}
                    {claimed != null && (
                      <div className="rounded-lg border border-yellow-500/30 bg-yellow-500/10 p-3 text-xs text-yellow-300">
                        <p className="font-bold">
                          Claims {bracketLabel(claimed)} years — check the CV
                          and its references
                        </p>
                        {String(data.experience) !== String(claimed) && (
                          <p className="mt-1 text-yellow-300/70">
                            Currently {data.experience} years: the claim
                            wasn&apos;t confirmed on an earlier review.
                          </p>
                        )}
                        {data.portfolioFile ? (
                          <button
                            type="button"
                            onClick={() => {
                              links?.refreshIfStale();
                              setPreviewFile({
                                file: data.portfolioFile as FileRecord,
                                label: "CV",
                              });
                            }}
                            className="mt-2 inline-flex items-center gap-1 rounded-lg bg-yellow-500/20 px-3 py-1.5 font-bold text-yellow-200 hover:bg-yellow-500/30 transition"
                          >
                            <span className="material-symbols-outlined text-[14px]">
                              description
                            </span>
                            Open CV
                          </button>
                        ) : (
                          <p className="mt-1 text-yellow-300/70">
                            No CV attached.
                          </p>
                        )}
                      </div>
                    )}
                    {data.bio && (
                      <div>
                        <span className="text-white/40 text-sm block mb-1">
                          Bio
                        </span>
                        <p className="text-white/80 text-sm leading-relaxed bg-black/20 rounded-lg p-3">
                          {data.bio}
                        </p>
                      </div>
                    )}
                    {data.companyName && (
                      <div className="flex justify-between items-center">
                        <span className="text-white/40 text-sm">
                          Company / Organization
                        </span>
                        <span className="text-white text-sm font-medium">
                          {data.companyName}
                        </span>
                      </div>
                    )}
                    {data.investmentRange != null && (
                      <div className="flex justify-between items-center">
                        <span className="text-white/40 text-sm">
                          Investment Range
                        </span>
                        <span className="text-white text-sm font-medium">
                          <Money amount={data.investmentRange} />
                        </span>
                      </div>
                    )}
                    {data.interests && data.interests.length > 0 && (
                      <div className="flex justify-between items-center">
                        <span className="text-white/40 text-sm">Interests</span>
                        <span className="text-white text-sm font-medium text-right">
                          {data.interests
                            .map((i) =>
                              i === "venue_equity"
                                ? "Financial Capital & Venue Equity"
                                : i === "physical_inventory"
                                  ? "Physical Equipment & Inventory"
                                  : i,
                            )
                            .join(", ")}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Identity Documents — an Investor is vetted on declared
                  capital and interests, not identity/business documents, so
                  none of this section applies to that role. */}
              {app.roleType !== "investor" && (
                <>
                  <div className="space-y-3">
                    <p className="text-xs text-white/40 uppercase tracking-widest font-bold flex items-center gap-2">
                      <span className="material-symbols-outlined text-[14px] text-yellow-400">
                        warning
                      </span>
                      Verify these documents carefully
                    </p>
                    <div className="grid grid-cols-2 gap-3">
                      <DocPreview
                        label="Primary Valid ID"
                        file={data.validId1}
                        flagged={app.flaggedDocuments?.includes("validId1")}
                        onPreview={(file, label) =>
                          setPreviewFile({ file, label })
                        }
                      />
                      {/* An Organizer is vetted as a person, not a business, so
                          they submit a background clearance and no tax or permit
                          documents — see the API's docs/adr/0005. */}
                      {app.roleType === "eventCoordinator" ? (
                        <DocPreview
                          label="Background Clearance"
                          file={data.backgroundClearanceFile}
                          flagged={app.flaggedDocuments?.includes(
                            "backgroundClearanceFile",
                          )}
                          onPreview={(file, label) =>
                            setPreviewFile({ file, label })
                          }
                        />
                      ) : (
                        <>
                          <DocPreview
                            label="NBI Clearance"
                            file={data.nbiFile}
                            flagged={app.flaggedDocuments?.includes("nbiFile")}
                            onPreview={(file, label) =>
                              setPreviewFile({ file, label })
                            }
                          />
                          <DocPreview
                            label="TIN ID / Certificate"
                            file={data.tinIdFile}
                            flagged={app.flaggedDocuments?.includes(
                              "tinIdFile",
                            )}
                            onPreview={(file, label) =>
                              setPreviewFile({ file, label })
                            }
                          />
                          <DocPreview
                            label="BIR 2303 / Permit"
                            file={data.birPermitFile}
                            flagged={app.flaggedDocuments?.includes(
                              "birPermitFile",
                            )}
                            onPreview={(file, label) =>
                              setPreviewFile({ file, label })
                            }
                          />
                          {/* A Provider may also attach a background
                              clearance (app#536). */}
                          {data.backgroundClearanceFile && (
                            <DocPreview
                              label="Background Clearance"
                              file={data.backgroundClearanceFile}
                              flagged={app.flaggedDocuments?.includes(
                                "backgroundClearanceFile",
                              )}
                              onPreview={(file, label) =>
                                setPreviewFile({ file, label })
                              }
                            />
                          )}
                        </>
                      )}
                    </div>
                  </div>

                  {/* Selfie & Portfolio */}
                  <div className="grid grid-cols-2 gap-3">
                    <DocPreview
                      label="Verification Selfie"
                      file={data.selfieFile}
                      flagged={app.flaggedDocuments?.includes("selfieFile")}
                      onPreview={(file, label) =>
                        setPreviewFile({ file, label })
                      }
                    />
                    {data.portfolioFile !== undefined && (
                      <DocPreview
                        label={
                          claimed != null
                            ? `CV (claims ${bracketLabel(claimed)} years)`
                            : "Portfolio / Resume"
                        }
                        file={data.portfolioFile}
                        flagged={app.flaggedDocuments?.includes(
                          "portfolioFile",
                        )}
                        onPreview={(file, label) =>
                          setPreviewFile({ file, label })
                        }
                      />
                    )}
                  </div>
                  {!!data.portfolioUrls?.length && (
                    <PortfolioLinks urls={data.portfolioUrls} />
                  )}
                </>
              )}

              {app.roleType === "investor" && (
                <div className="grid grid-cols-2 gap-3">
                  <DocPreview
                    label="Proof of Funds"
                    file={data.proofOfFunds}
                    onPreview={(file, label) => setPreviewFile({ file, label })}
                  />
                </div>
              )}
            </>
          )}

          {app.status === "revision_requested" && (
            <div className="bg-orange-500/10 border border-orange-500/20 rounded-xl p-4">
              <p className="text-xs text-orange-400/60 uppercase tracking-wider mb-1">
                Needs revision — flagged above
              </p>
              {app.revisionNote && (
                <p className="text-orange-300 text-sm">
                  &quot;{app.revisionNote}&quot;
                </p>
              )}
              <p className="text-orange-300/50 text-xs mt-2">
                Only the flagged documents need to be replaced — the rest of the
                application stands.
              </p>
            </div>
          )}

          {app.status === "rejected" && app.rejectionReason && (
            <div className="bg-red-500/10 border border-red-500/20 rounded-xl p-4">
              <p className="text-xs text-red-400/60 uppercase tracking-wider mb-1">
                Rejection Reason
              </p>
              <p className="text-red-300 text-sm">
                &quot;{app.rejectionReason}&quot;
              </p>
            </div>
          )}
        </div>

        {/* Footer actions */}
        {app.status === "pending" && claimed == null && (
          <div className="p-6 border-t border-white/5 flex gap-3 shrink-0">
            <button
              onClick={() => onApprove(app.id)}
              disabled={processing}
              className="flex-1 py-3 rounded-xl bg-green-500/20 text-green-400 font-bold text-sm hover:bg-green-500/30 transition disabled:opacity-50"
            >
              Approve
            </button>
            <button
              onClick={() => onReject(app)}
              disabled={processing}
              className="flex-1 py-3 rounded-xl bg-red-500/20 text-red-400 font-bold text-sm hover:bg-red-500/30 transition disabled:opacity-50"
            >
              Reject / Flag Documents
            </button>
          </div>
        )}
        {app.status === "pending" && claimed != null && (
          // A claim of more than 30 years is settled with the approval
          // (api#423). Kept to two short rows, so the documents above,
          // the CV included, keep their room.
          <div className="p-4 border-t border-white/5 grid grid-cols-2 gap-2 shrink-0">
            <button
              onClick={() => onApprove(app.id, "claimed")}
              disabled={processing}
              className={`py-2.5 rounded-xl bg-green-500/20 text-green-400 font-bold text-sm hover:bg-green-500/30 transition disabled:opacity-50 ${
                claimed > BASE_MAX_YEARS ? "" : "col-span-2"
              }`}
            >
              Approve at {bracketLabel(claimed)} years
            </button>
            {/* A 30+ claim is stored as 30, so approving at 30 is the same. */}
            {claimed > BASE_MAX_YEARS && (
              <button
                onClick={() => onApprove(app.id, "base")}
                disabled={processing}
                className="py-2.5 rounded-xl bg-green-500/10 text-green-400/80 font-bold text-sm hover:bg-green-500/20 transition disabled:opacity-50"
              >
                Approve at {BASE_MAX_YEARS} years
              </button>
            )}
            <button
              onClick={() => onCantConfirmClaim(app)}
              disabled={processing}
              title={`Set experience to ${BASE_MAX_YEARS} and flag the CV for re-upload`}
              className="py-2.5 rounded-xl bg-orange-500/20 text-orange-300 font-bold text-sm hover:bg-orange-500/30 transition disabled:opacity-50"
            >
              Can&apos;t confirm CV
            </button>
            <button
              onClick={() => onReject(app)}
              disabled={processing}
              className="py-2.5 rounded-xl bg-red-500/20 text-red-400 font-bold text-sm hover:bg-red-500/30 transition disabled:opacity-50"
            >
              Reject / Flag
            </button>
          </div>
        )}
      </DialogPanel>

      {previewFile && (
        <FilePreviewModal
          file={
            (findFileById(app, previewFile.file.id) as
              FileRecord | undefined) ?? previewFile.file
          }
          label={previewFile.label}
          onClose={() => setPreviewFile(null)}
        />
      )}
    </div>
  );
}

// Under `admin-data`, which the socket's `admin:pending` topic invalidates
// (TOPIC_QUERY_KEYS in shared/lib/realtime.ts) — the API emits it on every
// review. This list used to be fetched once into component state, outside
// React Query, so an approval (this admin's in another tab, or another
// admin's) never reached it until the page was reloaded.
const ROLE_APPLICATIONS_KEY = ["admin-data", "role-applications"];

export const AdminSubmissionsTable: React.FC = () => {
  const queryClient = useQueryClient();
  const {
    data: applications = [],
    isLoading,
    isError,
    dataUpdatedAt,
    refetch,
  } = useQuery({
    queryKey: ROLE_APPLICATIONS_KEY,
    queryFn: async (): Promise<RoleApplication[]> => {
      const { data } = await api.get("/role-requests/list");
      return data.data || [];
    },
  });
  useEffect(() => {
    if (isError) toast.error("Failed to load role applications");
  }, [isError]);
  const documentLinks = useFreshDocumentLinks({ dataUpdatedAt, refetch });

  // Apply a decision on screen at once, then refetch everything under
  // `admin-data` — this list, and the counts and badges elsewhere in the
  // console that the decision also changed.
  const setApplications = (
    update: (prev: RoleApplication[]) => RoleApplication[],
  ) => {
    queryClient.setQueryData<RoleApplication[]>(ROLE_APPLICATIONS_KEY, (prev) =>
      update(prev ?? []),
    );
    queryClient.invalidateQueries({ queryKey: ["admin-data"] });
  };
  const [filter, setFilter] = useState<"all" | RoleStatus>("all");
  const [processingId, setProcessingId] = useState<string | null>(null);
  const [selectedApp, setSelectedApp] = useState<RoleApplication | null>(null);
  const [rejectModal, setRejectModal] = useState<RoleApplication | null>(null);
  const [flaggedDocs, setFlaggedDocs] = useState<Set<string>>(new Set());
  const [reviewNote, setReviewNote] = useState("");
  // Lower a claim of more than 30 years to 30 with the revision (api#423).
  const [lowerClaim, setLowerClaim] = useState(false);

  useEffect(() => {
    if (!rejectModal) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [rejectModal]);

  const handleApprove = async (id: string, decision?: ExperienceDecision) => {
    setProcessingId(id);
    try {
      await api.patch(`/role-requests/review/${id}`, {
        status: "approved",
        ...(decision ? { experienceDecision: decision } : {}),
      });
      toast.success("Application approved — user role updated");

      // Invalidate queries to reflect new roles immediately
      queryClient.invalidateQueries({ queryKey: ["admin-data", "citizens"] });
      queryClient.invalidateQueries({ queryKey: ["me"] });

      setApplications((prev) =>
        prev.map((a) =>
          a.id === id ? { ...a, status: "approved" as RoleStatus } : a,
        ),
      );
      setSelectedApp((prev) =>
        prev?.id === id ? { ...prev, status: "approved" as RoleStatus } : prev,
      );
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to approve");
    } finally {
      setProcessingId(null);
    }
  };

  const closeRejectModal = () => {
    setRejectModal(null);
    setFlaggedDocs(new Set());
    setReviewNote("");
    setLowerClaim(false);
  };

  // "Request Revision" flags only the picked documents — everything else on
  // the application stands, and the applicant only has to replace those.
  const handleRequestRevision = async () => {
    if (!rejectModal || flaggedDocs.size === 0) return;
    const id = rejectModal.id;
    const documentList = Array.from(flaggedDocs);
    setProcessingId(id);
    try {
      await api.patch(`/role-requests/review/${id}`, {
        status: "revision_requested",
        flaggedDocuments: documentList,
        revisionNote: reviewNote,
        ...(lowerClaim ? { experienceDecision: "base" } : {}),
      });
      toast.success("Revision requested — applicant notified");
      const patch = {
        status: "revision_requested" as RoleStatus,
        flaggedDocuments: documentList,
        revisionNote: reviewNote,
      };
      setApplications((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      );
      setSelectedApp((prev) =>
        prev?.id === id ? { ...prev, ...patch } : prev,
      );
      closeRejectModal();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to request revision");
    } finally {
      setProcessingId(null);
    }
  };

  // Full reject — nothing carries over, the applicant has to start a fresh
  // application for this role.
  const handleRejectEntirely = async () => {
    // The applicant reads this reason (D6): the same rule as the API's.
    if (!rejectModal || rejectionReasonError(reviewNote)) return;
    const id = rejectModal.id;
    const reason = reviewNote.trim();
    setProcessingId(id);
    try {
      await api.patch(`/role-requests/review/${id}`, {
        status: "rejected",
        rejectionReason: reason,
      });
      toast.success("Application rejected");
      const patch = {
        status: "rejected" as RoleStatus,
        rejectionReason: reason,
      };
      setApplications((prev) =>
        prev.map((a) => (a.id === id ? { ...a, ...patch } : a)),
      );
      setSelectedApp((prev) =>
        prev?.id === id ? { ...prev, ...patch } : prev,
      );
      closeRejectModal();
    } catch (err: any) {
      toast.error(err.response?.data?.message || "Failed to reject");
    } finally {
      setProcessingId(null);
    }
  };

  const filtered =
    filter === "all"
      ? applications
      : applications.filter((a) => a.status === filter);

  return (
    <>
      <div className="glass-panel rounded-[2rem] overflow-hidden border border-white/5">
        <div className="p-6 border-b border-white/5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h3 className="text-xl font-display font-bold text-white">
              Role Applications
            </h3>
            <p className="text-xs text-white/40 mt-0.5">
              {applications.filter((a) => a.status === "pending").length}{" "}
              pending review
            </p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {(
              [
                "all",
                "pending",
                "revision_requested",
                "approved",
                "rejected",
                "withdrawn",
              ] as const
            ).map((f) => (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className={`px-4 py-2 rounded-full text-xs font-bold transition-colors ${
                  filter === f
                    ? "bg-accent text-black"
                    : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
                }`}
              >
                {f === "all" ? "All" : STATUS_LABELS[f]}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          {isLoading ? (
            <div className="flex items-center justify-center py-16 text-white/30 gap-3">
              <div className="w-5 h-5 border-2 border-white/20 border-t-accent rounded-full animate-spin" />
              Loading applications...
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-16 text-white/30 gap-2">
              <span className="material-symbols-outlined text-[40px]">
                inbox
              </span>
              <p className="text-sm">
                No {filter === "all" ? "" : filter} applications
              </p>
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-white/5 text-white/40 text-xs uppercase tracking-wider">
                  <th className="p-6 font-medium">Applicant</th>
                  <th className="p-6 font-medium">Role</th>
                  <th className="p-6 font-medium">Submitted</th>
                  <th className="p-6 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="text-sm">
                {filtered.map((app) => (
                  <tr
                    key={app.id}
                    onClick={() => {
                      setSelectedApp(app);
                      documentLinks.refreshIfStale();
                    }}
                    className="border-b border-white/5 hover:bg-white/5 transition-colors cursor-pointer group"
                  >
                    <td className="p-6">
                      <div className="font-bold text-white group-hover:text-accent transition-colors">
                        {app.user?.name ?? "—"}
                      </div>
                      <div className="text-xs text-white/40">
                        {app.user?.email}
                      </div>
                    </td>
                    <td className="p-6">
                      <span className="inline-flex items-center px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-white/70">
                        {ROLE_LABELS[app.roleType] ?? app.roleType}
                      </span>
                    </td>
                    <td className="p-6 text-white/50 text-xs">
                      {new Date(app.createdAt).toLocaleDateString("en-US", {
                        month: "short",
                        day: "numeric",
                        year: "numeric",
                      })}
                    </td>
                    <td className="p-6 text-right">
                      <span
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold border ${STATUS_STYLES[app.status]}`}
                      >
                        <span className="material-symbols-outlined text-[13px]">
                          {STATUS_ICONS[app.status]}
                        </span>
                        {STATUS_LABELS[app.status]}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Detail Drawer */}
      {selectedApp && (
        <DocumentLinksContext.Provider value={documentLinks}>
          <ApplicationDetailDrawer
            // The newest copy from the list, so its document links are the
            // freshest ones; the drawer's own state is untouched by a refresh.
            app={
              applications.find((a) => a.id === selectedApp.id) ?? selectedApp
            }
            onClose={() => setSelectedApp(null)}
            onApprove={(id, decision) => handleApprove(id, decision)}
            onReject={(app) => {
              setSelectedApp(null);
              setRejectModal(app);
            }}
            onCantConfirmClaim={(app) => {
              setSelectedApp(null);
              setFlaggedDocs(new Set(["portfolioFile"]));
              setLowerClaim(true);
              setRejectModal(app);
            }}
            processing={processingId === selectedApp.id}
          />
        </DocumentLinksContext.Provider>
      )}

      {/* Reject / Request Revision Modal */}
      {rejectModal && (
        <div className="fixed inset-0 z-999 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <DialogPanel
            label="Reject or request revision"
            className="bg-surface border border-white/10 rounded-2xl p-8 max-w-md w-full space-y-4 max-h-[90vh] overflow-y-auto"
          >
            <div>
              <h3 className="text-white font-bold text-lg">
                Reject or Request Revision
              </h3>
              <p className="text-white/50 text-sm mt-1">
                Flag the specific documents that are wrong — only those get sent
                back to the applicant to re-upload. Leave nothing checked to
                reject the whole application instead.
              </p>
            </div>

            <div className="space-y-2">
              {DOCUMENT_FIELDS.filter(
                ({ key }) => getAppData(rejectModal)?.[key],
              ).map(({ key, label }) => {
                const checked = flaggedDocs.has(key);
                return (
                  <label
                    key={key}
                    className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition ${
                      checked
                        ? "bg-red-500/10 border-red-500/40"
                        : "bg-white/5 border-white/10 hover:border-white/20"
                    }`}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={(e) =>
                        setFlaggedDocs((prev) => {
                          const next = new Set(prev);
                          if (e.target.checked) next.add(key);
                          else next.delete(key);
                          return next;
                        })
                      }
                      className="w-4 h-4 accent-red-500"
                    />
                    <span className="text-white text-sm">{label}</span>
                  </label>
                );
              })}
            </div>

            {getAppData(rejectModal)?.claimedExperience != null && (
              <label className="flex items-start gap-3 rounded-xl border border-orange-500/30 bg-orange-500/10 p-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={lowerClaim}
                  onChange={(e) => setLowerClaim(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-orange-500"
                />
                <span className="text-sm text-orange-200">
                  Can&apos;t confirm the{" "}
                  {bracketLabel(
                    getAppData(rejectModal)?.claimedExperience ?? 0,
                  )}{" "}
                  claim: set experience to {BASE_MAX_YEARS}. The claim is kept,
                  so it can be approved later if a better CV comes back.
                </span>
              </label>
            )}

            <textarea
              value={reviewNote}
              onChange={(e) => setReviewNote(e.target.value)}
              placeholder={
                flaggedDocs.size > 0
                  ? "Explain what's wrong with the flagged document(s)"
                  : "Reason for rejecting the whole application"
              }
              rows={3}
              maxLength={REJECTION_REASON_MAX}
              className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-red-500/50 resize-none"
            />
            {/* Shown with flagged documents too: the reject button below is
                disabled by the same rule, so say why. */}
            {rejectionReasonError(reviewNote) && (
              <p className="text-[11px] -mt-1 text-red-400/80">
                To reject the whole application:{" "}
                {rejectionReasonError(reviewNote)}
              </p>
            )}

            <div className="flex flex-col gap-2 pt-1">
              <button
                onClick={handleRequestRevision}
                disabled={
                  !!processingId ||
                  flaggedDocs.size === 0 ||
                  // The applicant needs to know what the CV is missing.
                  (lowerClaim && reviewNote.trim() === "")
                }
                className="w-full py-2.5 rounded-xl bg-orange-500/80 text-white font-bold text-sm hover:bg-orange-500 transition disabled:opacity-30 disabled:cursor-not-allowed"
              >
                {processingId
                  ? "Sending…"
                  : `Request Revision${flaggedDocs.size > 0 ? ` (${flaggedDocs.size})` : ""}`}
              </button>
              <button
                onClick={handleRejectEntirely}
                disabled={!!processingId || !!rejectionReasonError(reviewNote)}
                className="w-full py-2.5 rounded-xl bg-red-500/80 text-white font-bold text-sm hover:bg-red-500 transition disabled:opacity-50"
              >
                {processingId ? "Rejecting…" : "Reject Entire Application"}
              </button>
              <button
                onClick={closeRejectModal}
                className="w-full py-2.5 rounded-xl bg-white/5 text-white/60 font-bold text-sm hover:bg-white/10 transition"
              >
                Cancel
              </button>
            </div>
          </DialogPanel>
        </div>
      )}
    </>
  );
};
