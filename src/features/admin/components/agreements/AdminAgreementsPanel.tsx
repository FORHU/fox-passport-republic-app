"use client";

import { useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { hasPermission } from "@/shared/lib/permissions";
import { agreementHref } from "@/shared/components/agreements/agreementLabels";
import { AgreementDetailView } from "./AgreementDetailView";
import { AgreementList } from "./AgreementList";
import { PrepareAgreementForm } from "./PrepareAgreementForm";
import { TemplateVersions } from "./TemplateVersions";

/**
 * Foxer agreements (api#943): templates, preparing one for a person, where
 * each one stands, and one agreement with its actions. An open agreement is in
 * the URL, so whoever has to countersign can be sent the link.
 *
 * Writing and preparing need `agreements:manage`; someone who may only
 * countersign sees the list and the agreements. The API checks both again.
 */
export default function AdminAgreementsPanel() {
  const user = useAuthStore((s) => s.user);
  const mayManage = hasPermission(user, "agreements:manage");
  const router = useRouter();
  const openId = useSearchParams().get("agreement");
  const [tab, setTab] = useState<"agreements" | "templates">("agreements");
  const [preparing, setPreparing] = useState(false);

  if (openId) return <AgreementDetailView key={openId} id={openId} />;

  if (preparing && mayManage) {
    return (
      <PrepareAgreementForm
        onCancel={() => setPreparing(false)}
        onPrepared={(id) => {
          setPreparing(false);
          router.push(agreementHref(id));
        }}
      />
    );
  }

  return (
    <div className="space-y-6">
      {mayManage && (
        <div className="flex gap-2">
          {(
            [
              ["agreements", "Agreements"],
              ["templates", "Templates"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
              className={`px-4 py-2 rounded-full text-xs font-bold ${
                tab === value
                  ? "bg-accent text-black"
                  : "bg-white/5 text-white/60 hover:bg-white/10 hover:text-white"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      )}
      {mayManage && tab === "templates" ? (
        <TemplateVersions />
      ) : (
        <AgreementList
          onPrepare={mayManage ? () => setPreparing(true) : undefined}
        />
      )}
    </div>
  );
}
