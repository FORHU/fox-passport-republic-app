"use client";

import React, { useCallback, useState, useId } from "react";
import { useApplyRole } from "@/features/role-application/hooks/useApplyRole";
import { Building2, Phone, MapPin, Hash, AlignLeft } from "lucide-react";
import Link from "next/link";
import { KycDocumentSection, FOXER_KYC_DOCUMENTS } from "./KycDocumentSection";
import SpecializationPicker from "./SpecializationPicker";
import { roleTextColor } from "@/shared/constants/roles";
import { ApplicationWizard, WizardStep } from "./ApplicationWizard";
import { TinField } from "@/shared/components/ui/TinField";
import { PhoneField } from "@/shared/components/ui/PhoneField";
import {
  CountryField,
  useCountryName,
} from "@/shared/components/ui/CountryField";
import { formatPhone, rehomePhone } from "@/shared/lib/phone";

const VENUE_CATEGORY_OPTIONS = [
  { value: "indoor", label: "Indoor" },
  { value: "outdoor", label: "Outdoor" },
  { value: "mix", label: "Indoor/Outdoor Mix" },
  { value: "hotel", label: "Hotel" },
  { value: "beach_resort", label: "Beach Resort" },
  { value: "garden", label: "Garden" },
  { value: "other", label: "Other" },
];

const ACCENT = "#C4E85A";

const LABEL = "text-sm font-bold text-white/80 uppercase tracking-wider";
const INPUT =
  "w-full bg-white/5 border border-white/10 rounded-xl py-3 pl-12 pr-4 text-white placeholder:text-white/30 focus:outline-none focus:border-accent/50 focus:bg-white/10 transition-colors";
const ICON =
  "pointer-events-none absolute inset-y-0 left-0 flex items-center pl-4 text-white/40";

export default function MayorApplicationClient() {
  const fieldId = useId();
  const { mutate: applyRole, isPending } = useApplyRole();

  const [formData, setFormData] = useState({
    businessName: "",
    // E.164 (`+639171234567`), from PhoneField.
    contactNumber: "",
    address: "",
    tinNumber: "",
    // ISO code of the business's country (CountryField). It sets the
    // contact number's and the TIN's format, and is stored as the TIN's.
    tinCountry: "",
    description: "",
    validId1FileId: "",
    nbiFileId: "",
    tinIdFileId: "",
    birPermitFileId: "",
    selfieFileId: "",
  });
  const [specializations, setSpecializations] = useState<string[]>([]);

  const handleFileUpload = (field: string, fileId: string) => {
    setFormData((prev) => ({ ...prev, [field]: fileId }));
  };

  // One country for the form: the contact number keeps its digits under the
  // new calling code; the TIN was masked for the old country, so it clears.
  const setCountry = useCallback(
    (country: string) =>
      setFormData((prev) => ({
        ...prev,
        tinCountry: country,
        contactNumber: prev.tinCountry
          ? rehomePhone(prev.contactNumber, prev.tinCountry, country)
          : prev.contactNumber,
        tinNumber: prev.tinCountry ? "" : prev.tinNumber,
      })),
    [],
  );
  const countryName = useCountryName(formData.tinCountry);
  const setContactNumber = useCallback(
    (contactNumber: string) =>
      setFormData((prev) => ({ ...prev, contactNumber })),
    [],
  );
  const setTinNumber = useCallback(
    (tinNumber: string) => setFormData((prev) => ({ ...prev, tinNumber })),
    [],
  );

  const handleChange = (
    e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>,
  ) => {
    setFormData((prev) => ({ ...prev, [e.target.name]: e.target.value }));
  };

  const uploaded = FOXER_KYC_DOCUMENTS.filter(
    (d) => formData[d.field as keyof typeof formData],
  ).length;

  const specializationLabels = specializations
    .map((v) => VENUE_CATEGORY_OPTIONS.find((o) => o.value === v)?.label ?? v)
    .join(", ");

  return (
    <ApplicationWizard
      accent={ACCENT}
      icon={<Building2 size={32} />}
      title={
        <>
          Apply to be a <span style={{ color: roleTextColor(ACCENT) }}>Venue Foxer</span>
        </>
      }
      subtitle="Provide your details to start listing and managing venues in the FoxPassport ecosystem."
      // Every other role application is its own page too — this is the one
      // place a venueFoxer applicant would otherwise be stuck.
      intro={
        <p className="text-center text-xs text-white/40">
          Looking for a different role?{" "}
          <Link
            href="/foxer/apply"
            className="text-white/70 underline hover:text-white"
          >
            Provider Foxer (Talent, Gear, Performer, or Event Coordinator)
          </Link>{" "}
          or{" "}
          <Link
            href="/creator-dashboard/apply"
            className="text-white/70 underline hover:text-white"
          >
            Event Foxer
          </Link>
          .
        </p>
      }
      summary={[
        { label: "Business / venue name", value: formData.businessName },
        { label: "Country", value: countryName },
        {
          label: "Contact number",
          value: formatPhone(formData.contactNumber),
        },
        { label: "Address", value: formData.address },
        { label: "TIN number", value: formData.tinNumber },
        { label: "Description", value: formData.description },
        { label: "Specializations", value: specializationLabels },
        {
          label: "Identity documents",
          value: `${uploaded} of ${FOXER_KYC_DOCUMENTS.length} uploaded`,
        },
      ]}
      agreement="By submitting this application, you confirm the details are accurate and agree to FoxPassport's Venue Foxer policies. Your application will be reviewed by our team."
      isPending={isPending}
      onSubmit={() =>
        applyRole({
          roleType: "venueFoxer",
          data: { ...formData, specializations },
        })
      }
    >
      <WizardStep
        label="Your venue"
        title="Your business"
        description="Who you are and where your venues are."
      >
        <div className="space-y-2">
          <label htmlFor={`${fieldId}-business-venue-name`} className={LABEL}>
            Business / Venue Name *
          </label>
          <div className="relative">
            <div className={ICON}>
              <Building2 size={18} />
            </div>
            <input
              id={`${fieldId}-business-venue-name`}
              required
              type="text"
              name="businessName"
              value={formData.businessName}
              onChange={handleChange}
              className={INPUT}
              placeholder="The Neon Lounge"
            />
          </div>
        </div>

        <CountryField
          value={formData.tinCountry}
          onChange={setCountry}
          labelClassName={LABEL}
          hint="Sets the format of your contact number and TIN."
        />

        <PhoneField
          required
          label="Contact Number"
          country={formData.tinCountry}
          countryName={countryName}
          value={formData.contactNumber}
          onChange={setContactNumber}
          icon={<Phone size={18} />}
          labelClassName={LABEL}
          inputClassName={INPUT}
        />

        <div className="space-y-2">
          <label htmlFor={`${fieldId}-complete-address`} className={LABEL}>
            Complete Address *
          </label>
          <div className="relative">
            <div className={ICON}>
              <MapPin size={18} />
            </div>
            <input
              id={`${fieldId}-complete-address`}
              required
              type="text"
              name="address"
              value={formData.address}
              onChange={handleChange}
              className={INPUT}
              placeholder="123 Makati Ave, Metro Manila"
            />
          </div>
        </div>

        <TinField
          required
          country={formData.tinCountry}
          countryName={countryName}
          value={formData.tinNumber}
          onChange={setTinNumber}
          icon={<Hash size={18} />}
          labelClassName={LABEL}
          inputClassName={INPUT}
        />

        <div className="space-y-2">
          <label htmlFor={`${fieldId}-description`} className={LABEL}>
            Description (Optional)
          </label>
          <div className="relative">
            <div className="pointer-events-none absolute left-0 top-3 flex items-start pl-4 text-white/40">
              <AlignLeft size={18} />
            </div>
            <textarea
              id={`${fieldId}-description`}
              name="description"
              value={formData.description}
              onChange={handleChange}
              rows={4}
              className={`${INPUT} resize-none`}
              placeholder="Tell us a bit about your spaces and what makes them unique..."
            />
          </div>
        </div>

        <SpecializationPicker
          options={VENUE_CATEGORY_OPTIONS}
          value={specializations}
          onChange={setSpecializations}
          accentColor={ACCENT}
        />
      </WizardStep>

      <WizardStep
        label="Documents"
        title="Verify your business"
        description="Upload each document marked with an asterisk. Your files are private."
        validate={() =>
          uploaded < FOXER_KYC_DOCUMENTS.length
            ? "Upload all the required documents before continuing."
            : null
        }
      >
        <KycDocumentSection onUpload={handleFileUpload} compact />
      </WizardStep>
    </ApplicationWizard>
  );
}
