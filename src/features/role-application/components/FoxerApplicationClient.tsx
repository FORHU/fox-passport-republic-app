"use client";

import React, { useCallback, useId, useState } from "react";
import { useApplyRole } from "@/features/role-application/hooks/useApplyRole";
import { eventCoordinatorSubmission } from "@/features/role-application/lib/application-types";
import {
  Briefcase,
  Package,
  Tag,
  Hash,
  UserCircle,
  Link as LinkIcon,
  BadgeCheck,
  ClipboardCheck,
  MapPin,
  Store,
} from "lucide-react";
import Link from "next/link";
import {
  KycDocumentSection,
  FOXER_KYC_DOCUMENTS,
  ORGANIZER_KYC_DOCUMENTS,
} from "./KycDocumentSection";
import SpecializationPicker from "./SpecializationPicker";
import { useProviderSpecialties } from "@/shared/api/providerSpecialties";
import { ApplicationWizard, WizardStep } from "./ApplicationWizard";
import {
  CascadingLocationFields,
  type LocationValue,
} from "@/shared/components/ui/CascadingLocationFields";
import { TinField } from "@/shared/components/ui/TinField";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { EVENT_COORDINATOR_SPECIALTY } from "@/shared/lib/event-coordinator";
import {
  CountryField,
  useCountryName,
} from "@/shared/components/ui/CountryField";
import { FieldControl, FieldError } from "@/shared/components/ui/FieldError";
import {
  portfolioUrlsError,
  splitPortfolioUrls,
} from "@/shared/lib/portfolioUrls";
import {
  experienceClaimError,
  toYearsOfExperience,
  typedBracketLabel,
  wholeYearsMessage,
  yearsMax,
  yearsOfExperienceError,
} from "../utils/yearsOfExperience";
import { useYearsOfExperienceInput } from "../hooks/useYearsOfExperienceInput";
import ExperienceClaim from "./ExperienceClaim";

// An Organizer's specializations are the kinds of events and venues they have
// helped run, so they draw on both the API's EventCategory and VenueCategory.
const ORGANIZER_CATEGORY_OPTIONS = [
  { value: "wedding", label: "Weddings" },
  { value: "birthday", label: "Birthdays" },
  { value: "corporate", label: "Corporate" },
  { value: "social", label: "Social" },
  { value: "indoor", label: "Indoor Venues" },
  { value: "outdoor", label: "Outdoor Venues" },
  { value: "hotel", label: "Hotels" },
  { value: "beach_resort", label: "Beach Resorts" },
  { value: "garden", label: "Gardens" },
];

// Asked of Providers who pick Event coordinators (api#527).
const CLEARANCE_DOCUMENT = {
  field: "backgroundClearanceFileId",
  label: "Police / Background Clearance *",
};

type ProviderType = "provider" | "eventCoordinator";

const PROVIDER_TABS: { type: ProviderType; label: string; color: string }[] = [
  { type: "provider", label: "Provider Foxer", color: "var(--periwinkle)" },
  {
    type: "eventCoordinator",
    label: "Event Coordinator",
    color: "var(--periwinkle)",
  },
];

const LABEL = "text-sm font-bold text-white/80 uppercase tracking-wider";
const INPUT_BASE =
  "w-full bg-white/5 border border-white/10 rounded-xl py-3 text-white placeholder:text-white/30 focus:outline-none focus:bg-white/10 transition-colors";

/** A labelled text field with a leading icon, tinted to the role's colour. */
function IconField({
  label,
  hint,
  icon,
  accent,
  error,
  ...input
}: {
  label: string;
  hint?: string;
  icon: React.ReactNode;
  accent: string;
  /** Shown under the field, which is then marked invalid. */
  error?: string | null;
} & React.InputHTMLAttributes<HTMLInputElement>) {
  const inputId = useId();
  const errorId = `${inputId}-error`;
  return (
    <div className="space-y-2">
      <label htmlFor={inputId} className={LABEL}>{label}</label>
      {hint && <p className="mb-1 text-xs text-white/40">{hint}</p>}
      <FieldControl invalid={!!error}>
        <div className="pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-white/40">
          {icon}
        </div>
        <input
          id={inputId}
          {...input}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? errorId : undefined}
          className={`${INPUT_BASE} pl-12 ${error ? "field-invalid pr-10" : "pr-4"}`}
          onFocus={(e) =>
            (e.currentTarget.style.borderColor = `color-mix(in srgb, ${accent} 50%, transparent)`)
          }
          onBlur={(e) => (e.currentTarget.style.borderColor = "")}
        />
      </FieldControl>
      <FieldError id={errorId} message={error} />
    </div>
  );
}

const splitList = (value: string) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

const labelsFor = (
  options: { value: string; label: string }[],
  values: string[],
) =>
  values.map((v) => options.find((o) => o.value === v)?.label ?? v).join(", ");

export default function FoxerApplicationClient({
  initialType = "provider",
}: {
  initialType?: ProviderType;
}) {
  const fieldId = useId();
  const { mutate: applyRole, isPending } = useApplyRole();
  // Event Coordinator is a Provider specialty (api#527): a Provider asks for it
  // with the Event Coordinator application; anyone else applies as a Provider
  // and picks Event coordinators.
  const isProvider = useAuthStore((s) =>
    (s.user?.roleType ?? []).includes("providerFoxer"),
  );
  const coordinatorViaProvider =
    initialType === "eventCoordinator" && !isProvider;
  const [providerType, setProviderType] = useState<ProviderType>(
    coordinatorViaProvider ? "provider" : initialType,
  );
  const [coordinatorHint, setCoordinatorHint] = useState(
    coordinatorViaProvider,
  );

  // Provider Form State — unified equipment, services & live talent
  const [providerData, setProviderData] = useState({
    businessName: "",
    assetTypes: "",
    serviceTypes: "",
    portfolioUrls: "",
    experience: "",
    // The CV behind a claim of more than 30 years (api#423).
    portfolioFileId: "",
    nbiClearanceIdNumber: "",
    tinNumber: "",
    // ISO code of the country that issued the TIN (CountryField).
    tinCountry: "",
    validId1FileId: "",
    nbiFileId: "",
    tinIdFileId: "",
    birPermitFileId: "",
    selfieFileId: "",
    // Required when Event coordinators is picked (api#527).
    backgroundClearanceFileId: "",
  });
  // The TIN was masked for the old country, so a new country clears it.
  const setTinCountry = useCallback(
    (tinCountry: string) =>
      setProviderData((prev) => ({
        ...prev,
        tinCountry,
        tinNumber: prev.tinCountry ? "" : prev.tinNumber,
      })),
    [],
  );
  const tinCountryName = useCountryName(providerData.tinCountry);
  const setTinNumber = useCallback(
    (tinNumber: string) => setProviderData((prev) => ({ ...prev, tinNumber })),
    [],
  );
  const [providerSpecializations, setProviderSpecializations] = useState<
    string[]
  >(coordinatorViaProvider ? [EVENT_COORDINATOR_SPECIALTY] : []);
  const picksCoordinator = providerSpecializations.includes(
    EVENT_COORDINATOR_SPECIALTY,
  );
  // Coordinators see guest lists and sales, so they add a clearance.
  const providerKycDocs = picksCoordinator
    ? [...FOXER_KYC_DOCUMENTS, CLEARANCE_DOCUMENT]
    : FOXER_KYC_DOCUMENTS;
  const chooseTab = (type: ProviderType) => {
    if (type === "eventCoordinator" && !isProvider) {
      setProviderType("provider");
      setProviderSpecializations((prev) =>
        prev.includes(EVENT_COORDINATOR_SPECIALTY)
          ? prev
          : [...prev, EVENT_COORDINATOR_SPECIALTY],
      );
      setCoordinatorHint(true);
      return;
    }
    setProviderType(type);
  };
  // A Provider's specialties come from the API's catalog, the list it checks
  // the application against (RR-3).
  const { data: providerSpecialties = [] } = useProviderSpecialties();
  const providerCategoryOptions = providerSpecialties.map((s) => ({
    value: s.slug,
    label: s.name,
  }));

  // Organizer Form State — mirrors the API's OrganizerApplication
  // Picked as country → state → city; saved as one string in
  // `organizerData.location`, which is what the application stores.
  const [organizerPlace, setOrganizerPlace] = useState<LocationValue>({
    country: "",
    state: "",
    city: "",
  });
  const [organizerData, setOrganizerData] = useState({
    bio: "",
    experience: "",
    location: "",
    validId1FileId: "",
    backgroundClearanceFileId: "",
    selfieFileId: "",
    // The CV behind a claim of more than 30 years (api#423).
    portfolioFileId: "",
  });
  const [organizerSpecializations, setOrganizerSpecializations] = useState<
    string[]
  >([]);

  const handleFileUpload = (field: string, fileId: string) => {
    if (providerType === "eventCoordinator") {
      setOrganizerData((prev) => ({ ...prev, [field]: fileId }));
    } else {
      setProviderData((prev) => ({ ...prev, [field]: fileId }));
    }
  };

  const handleProviderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setProviderData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  // Up to 30 years, or 50 with "more than 30" ticked and a CV (api#423). An
  // edit over the limit is refused, so the field keeps its value.
  const [providerClaiming, setProviderClaiming] = useState(false);
  const [organizerClaiming, setOrganizerClaiming] = useState(false);
  const providerMax = yearsMax(providerClaiming);
  const organizerMax = yearsMax(organizerClaiming);
  const providerExperienceInput = useYearsOfExperienceInput(providerMax);
  const organizerExperienceInput = useYearsOfExperienceInput(organizerMax);

  const DIGIT_FIELD_MAX_LENGTH: Record<string, number> = {
    nbiClearanceIdNumber: 18,
  };

  const handleProviderDigitsChange = (
    e: React.ChangeEvent<HTMLInputElement>,
  ) => {
    const { name, value } = e.target;
    const digits = value
      .replace(/\D/g, "")
      .slice(0, DIGIT_FIELD_MAX_LENGTH[name]);
    setProviderData((prev) => ({ ...prev, [name]: digits }));
  };

  // Kept as typed and checked instead: stripping non-digits turned "2.5" into
  // "25" (app#327).
  const providerExperienceError =
    yearsOfExperienceError(providerData.experience, providerMax) ??
    experienceClaimError(
      providerData.experience,
      providerClaiming,
      !!providerData.portfolioFileId,
    );
  const providerLinksError = portfolioUrlsError(providerData.portfolioUrls);
  // What the fields show: also says why an edit over the limit was refused.
  const providerExperienceMessage = providerExperienceInput.error(
    providerData.experience,
  );
  const organizerExperienceMessage = organizerExperienceInput.error(
    organizerData.experience,
  );

  const submit = () => {
    if (providerType === "provider") {
      applyRole({
        roleType: "providerFoxer",
        data: {
          businessName: providerData.businessName.trim() || undefined,
          assetTypes: splitList(providerData.assetTypes),
          serviceTypes: splitList(providerData.serviceTypes),
          portfolioUrls: splitPortfolioUrls(providerData.portfolioUrls),
          experience: toYearsOfExperience(providerData.experience, providerMax),
          portfolioFileId: providerClaiming
            ? providerData.portfolioFileId || undefined
            : undefined,
          nbiClearanceIdNumber: providerData.nbiClearanceIdNumber || undefined,
          tinNumber: providerData.tinNumber || undefined,
          tinCountry: providerData.tinNumber
            ? providerData.tinCountry
            : undefined,
          validId1FileId: providerData.validId1FileId || undefined,
          nbiFileId: providerData.nbiFileId || undefined,
          tinIdFileId: providerData.tinIdFileId || undefined,
          birPermitFileId: providerData.birPermitFileId || undefined,
          selfieFileId: providerData.selfieFileId || undefined,
          backgroundClearanceFileId: picksCoordinator
            ? providerData.backgroundClearanceFileId || undefined
            : undefined,
          specializations: providerSpecializations,
        },
      });
    } else if (providerType === "eventCoordinator") {
      applyRole(
        eventCoordinatorSubmission({
          ...organizerData,
          experience: toYearsOfExperience(
            organizerData.experience,
            organizerMax,
          ),
          portfolioFileId: organizerClaiming
            ? organizerData.portfolioFileId || undefined
            : undefined,
          specializations: organizerSpecializations,
        }),
      );
    }
  };

  const accent =
    PROVIDER_TABS.find((t) => t.type === providerType)?.color ?? "#A3A8F5";

  const countUploaded = (
    docs: { field: string }[],
    data: Record<string, string>,
  ) => docs.filter((d) => data[d.field]).length;

  const docsMessage = (done: number, total: number) =>
    done < total
      ? "Upload all the required documents before continuing."
      : null;

  const providerDocs = countUploaded(providerKycDocs, providerData);
  const orgDocs = countUploaded(ORGANIZER_KYC_DOCUMENTS, organizerData);

  const docsRow = (done: number, total: number) => ({
    label: "Identity documents",
    value: `${done} of ${total} uploaded`,
  });

  const icon =
    providerType === "eventCoordinator" ? (
      <ClipboardCheck size={32} />
    ) : (
      <Store size={32} />
    );

  const summary =
    providerType === "eventCoordinator"
      ? [
          { label: "About you", value: organizerData.bio },
          {
            label: "Years of experience",
            value:
              organizerClaiming && typedBracketLabel(organizerData.experience)
                ? `${typedBracketLabel(organizerData.experience)} (CV attached)`
                : organizerData.experience,
          },
          { label: "Where you work", value: organizerData.location },
          {
            label: "Specializations",
            value: labelsFor(
              ORGANIZER_CATEGORY_OPTIONS,
              organizerSpecializations,
            ),
          },
          docsRow(orgDocs, ORGANIZER_KYC_DOCUMENTS.length),
        ]
      : [
          {
            label: "Business / Brand name",
            value: providerData.businessName || "Independent",
          },
          {
            label: "Equipment types",
            value: providerData.assetTypes || "None",
          },
          {
            label: "Service & talent types",
            value: providerData.serviceTypes || "None",
          },
          {
            label: "Years of experience",
            value: !providerData.experience
              ? "Not specified"
              : providerClaiming && typedBracketLabel(providerData.experience)
                ? `${typedBracketLabel(providerData.experience)} (CV attached)`
                : providerData.experience,
          },
          {
            label: "Portfolio links",
            value: providerData.portfolioUrls || "None",
          },
          {
            label: "NBI clearance ID",
            value: providerData.nbiClearanceIdNumber || "None",
          },
          {
            label: "TIN number",
            value: providerData.tinNumber
              ? `${providerData.tinNumber} (${tinCountryName})`
              : "None",
          },
          {
            label: "Specializations",
            value: labelsFor(providerCategoryOptions, providerSpecializations),
          },
          docsRow(providerDocs, providerKycDocs.length),
        ];

  const intro = (
    <div className="space-y-5">
      {/* Provider Type Toggle */}
      <div className="flex rounded-xl bg-white/5 p-1">
        {PROVIDER_TABS.map((tab) => {
          const active = providerType === tab.type;
          return (
            <button
              key={tab.type}
              type="button"
              onClick={() => chooseTab(tab.type)}
              aria-pressed={active}
              className={`flex-1 cursor-pointer rounded-lg px-1 py-3 text-[11px] font-bold uppercase tracking-wider transition-all sm:text-sm ${
                active
                  ? "text-black shadow-lg"
                  : "text-white/50 hover:text-white"
              }`}
              style={active ? { backgroundColor: tab.color } : undefined}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {coordinatorHint && providerType === "provider" && (
        <p className="rounded-xl bg-white/5 px-4 py-3 text-sm text-white/70">
          Event Coordinator is a Provider specialty. Apply as a Provider: Event
          coordinators is picked for you below, and it needs a police or
          background clearance.
        </p>
      )}

      {/* Event Foxer and Venue Foxer have their own applications with their
          own fields, so they link out rather than sit in the tab bar. */}
      <p className="text-center text-xs text-white/40">
        Want to host events or list a venue instead?{" "}
        <Link
          href="/creator-dashboard/apply"
          className="text-white/70 underline hover:text-white"
        >
          Apply as an Event Foxer
        </Link>{" "}
        or{" "}
        <Link
          href="/venue-foxer/apply"
          className="text-white/70 underline hover:text-white"
        >
          Venue Foxer
        </Link>
        .
      </p>
    </div>
  );

  return (
    // Keyed by role so changing it starts that role's form fresh, rather than
    // reusing the previous role's inputs and uploads.
    <ApplicationWizard
      key={providerType}
      accent={accent}
      icon={icon}
      title={
        providerType === "eventCoordinator" ? (
          <>
            Apply to be an{" "}
            <span style={{ color: accent }}>Event Coordinator</span>
          </>
        ) : (
          <>
            Apply to be a <span style={{ color: accent }}>Provider Foxer</span>
          </>
        )
      }
      subtitle={
        providerType === "eventCoordinator"
          ? "Once approved, Mayors and Event Foxers can invite you to execute event logistics and manage on-site operations."
          : "Provide your details to start supplying equipment, professional talent, or live entertainment in FoxPassport."
      }
      intro={intro}
      summary={summary}
      agreement="By submitting this application, you confirm the details are accurate and agree to FoxPassport's provider policies and quality standards. Your application will be reviewed by our team."
      isPending={isPending}
      onSubmit={submit}
    >
      {providerType === "provider" ? (
        <>
          <WizardStep
            label="Offerings"
            title="Your offerings"
            description="What you supply — equipment rentals, professional services, or live performances."
            validate={() =>
              providerExperienceError ??
              providerLinksError ??
              (providerSpecializations.length > 0
                ? null
                : "Pick at least one specialty.")
            }
          >
            <IconField
              label="Business or Brand Name (Optional)"
              accent={accent}
              icon={<Briefcase size={18} />}
              type="text"
              name="businessName"
              value={providerData.businessName}
              onChange={handleProviderChange}
              placeholder="e.g. Acme Sound & Lighting, DJ Apex, etc."
            />
            <IconField
              label="Equipment & Gear (Optional)"
              hint="Comma-separated (e.g. Sound Systems, Stage Lighting, Furniture)"
              accent={accent}
              icon={<Package size={18} />}
              type="text"
              name="assetTypes"
              value={providerData.assetTypes}
              onChange={handleProviderChange}
              placeholder="Sound Systems, Lighting, Props, Furniture..."
            />
            <IconField
              label="Services & Live Acts (Optional)"
              hint="Comma-separated (e.g. Photography, Catering, DJ, Band, Staffing)"
              accent={accent}
              icon={<Tag size={18} />}
              type="text"
              name="serviceTypes"
              value={providerData.serviceTypes}
              onChange={handleProviderChange}
              placeholder="Photography, Catering, DJ, Live Band..."
            />
            <IconField
              label="Years of Experience (Optional)"
              accent={accent}
              icon={<UserCircle size={18} />}
              type="text"
              inputMode="numeric"
              name="experience"
              // Chrome's remembered entries paint the field light and are no
              // help here.
              autoComplete="off"
              value={providerData.experience}
              onChange={(e) => {
                if (providerExperienceInput.accept(e.target.value)) {
                  handleProviderChange(e);
                }
              }}
              error={providerExperienceMessage}
              placeholder="e.g. 3"
            />
            {/* Offered only once more than 30 has been refused (api#423). */}
            {(providerExperienceInput.offerClaim || providerClaiming) && (
              <ExperienceClaim
                claiming={providerClaiming}
                years={providerData.experience}
                onClaimingChange={setProviderClaiming}
                onCvUploaded={(id) => handleFileUpload("portfolioFileId", id)}
                onCvCleared={() => handleFileUpload("portfolioFileId", "")}
              />
            )}
            <IconField
              label="Portfolio / Website Links (Optional)"
              accent={accent}
              icon={<LinkIcon size={18} />}
              type="text"
              name="portfolioUrls"
              value={providerData.portfolioUrls}
              onChange={handleProviderChange}
              error={providerLinksError}
              hint="Up to 5 full web addresses, separated by commas."
              placeholder="https://instagram.com/..., https://portfolio.com"
            />
            <SpecializationPicker
              options={providerCategoryOptions}
              value={providerSpecializations}
              onChange={setProviderSpecializations}
              accentColor={accent}
              max={Infinity}
              required
            />
          </WizardStep>

          <WizardStep
            label="Verification"
            title="Provider verification"
            description="Provide your verification details to start offering on FoxPassport."
            validate={() => docsMessage(providerDocs, providerKycDocs.length)}
          >
            <CountryField
              value={providerData.tinCountry}
              onChange={setTinCountry}
              labelClassName={LABEL}
              hint="Sets the format of your TIN."
            />
            <TinField
              country={providerData.tinCountry}
              countryName={tinCountryName}
              value={providerData.tinNumber}
              onChange={setTinNumber}
              icon={<Hash size={18} />}
              labelClassName={LABEL}
              inputClassName={`${INPUT_BASE} pl-12 pr-4`}
              accent={accent}
            />
            <IconField
              label="NBI Clearance ID (Optional)"
              accent={accent}
              icon={<BadgeCheck size={18} />}
              type="text"
              inputMode="numeric"
              name="nbiClearanceIdNumber"
              maxLength={18}
              value={providerData.nbiClearanceIdNumber}
              onChange={handleProviderDigitsChange}
              placeholder="XXXX-XXXX-XXXX"
            />
            <KycDocumentSection
              onUpload={handleFileUpload}
              documents={providerKycDocs}
              compact
            />
          </WizardStep>
        </>
      ) : providerType === "eventCoordinator" ? (
        <>
          <WizardStep
            label="About you"
            title="About you"
            description="The events and venues you've helped run, and where."
            validate={() =>
              // Required: `required` catches "", this also catches "  ".
              (toYearsOfExperience(organizerData.experience, organizerMax) ===
              undefined
                ? wholeYearsMessage(organizerMax)
                : null) ??
              experienceClaimError(
                organizerData.experience,
                organizerClaiming,
                !!organizerData.portfolioFileId,
              ) ??
              (organizerPlace.city
                ? null
                : "Choose where you usually work — country, state and city.")
            }
          >
            <div className="space-y-2">
              <label htmlFor={`${fieldId}-about-you`} className={LABEL}>About You *</label>
              <textarea id={`${fieldId}-about-you`}
                required
                name="bio"
                rows={4}
                value={organizerData.bio}
                onChange={(e) =>
                  setOrganizerData((prev) => ({
                    ...prev,
                    bio: e.target.value,
                  }))
                }
                className={`${INPUT_BASE} resize-none px-4`}
                placeholder="The events and venues you've helped run, and what you did there."
              />
            </div>

            <IconField
              label="Years of Experience *"
              accent={accent}
              icon={<UserCircle size={18} />}
              required
              type="text"
              inputMode="numeric"
              name="experience"
              autoComplete="off"
              value={organizerData.experience}
              onChange={(e) => {
                const experience = e.target.value;
                if (!organizerExperienceInput.accept(experience)) return;
                setOrganizerData((prev) => ({ ...prev, experience }));
              }}
              error={organizerExperienceMessage}
              placeholder="e.g. 3"
            />
            {/* Offered only once more than 30 has been refused (api#423). */}
            {(organizerExperienceInput.offerClaim || organizerClaiming) && (
              <ExperienceClaim
                claiming={organizerClaiming}
                years={organizerData.experience}
                onClaimingChange={setOrganizerClaiming}
                onCvUploaded={(id) => handleFileUpload("portfolioFileId", id)}
                onCvCleared={() => handleFileUpload("portfolioFileId", "")}
              />
            )}

            <div className="space-y-2">
              <span id={`${fieldId}-where-you-usually-label`} className={`${LABEL} flex items-center gap-2`}>
                <MapPin size={16} className="text-white/40" />
                Where you usually work *
              </span>
              <div role="group" aria-labelledby={`${fieldId}-where-you-usually-label`}>
              <CascadingLocationFields
                value={organizerPlace}
                onChange={(next) => {
                  setOrganizerPlace(next);
                  setOrganizerData((prev) => ({
                    ...prev,
                    location: [next.city, next.state, next.country]
                      .filter(Boolean)
                      .join(", "),
                  }));
                }}
              /></div>
            </div>

            <SpecializationPicker
              options={ORGANIZER_CATEGORY_OPTIONS}
              value={organizerSpecializations}
              onChange={setOrganizerSpecializations}
              accentColor={accent}
            />
          </WizardStep>

          <WizardStep
            label="Documents"
            title="Verify your identity"
            description="Event Coordinators see guest lists and help run other people's venues and events, so we verify who you are before anyone can invite you."
            validate={() =>
              docsMessage(orgDocs, ORGANIZER_KYC_DOCUMENTS.length)
            }
          >
            <KycDocumentSection
              onUpload={handleFileUpload}
              documents={ORGANIZER_KYC_DOCUMENTS}
              compact
            />
          </WizardStep>
        </>
      ) : null}
    </ApplicationWizard>
  );
}