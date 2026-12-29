"use client";

import { useId, useState, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import api from "@/shared/lib/axios";

type Responsible = "provider" | "platform" | "client" | "undetermined";

interface Assessment {
  id: string;
  responsible: Responsible;
  providerId: string | null;
  agreementId: string | null;
  reason: string;
  evidence: string;
  createdAt: string;
}

interface Assessments {
  assessments: Assessment[];
  /** Everyone paid from the payment, with the agreements they signed. */
  providers: {
    id: string;
    name: string | null;
    agreements: { id: string; role: string; effectiveAt: string }[];
  }[];
}

const LABEL: Record<Responsible, string> = {
  undetermined: "Not known yet",
  provider: "The provider",
  platform: "FoxPassport",
  client: "The client",
};
const MIN = 10;
const FIELD =
  "w-full rounded-xl border border-white/10 bg-surface px-4 py-2 text-sm text-white focus:border-accent focus:outline-none";
const day = (iso: string) => new Date(iso).toLocaleDateString();

/**
 * Who was responsible for a chargeback, and why (api#1003). Every assessment
 * is kept and the newest stands. It moves no money.
 */
export default function ChargebackResponsibility({
  chargebackId,
}: {
  chargebackId: string;
}) {
  const id = useId();
  const qc = useQueryClient();
  const [open, setOpen] = useState(false);
  const [responsible, setResponsible] = useState<Responsible>("undetermined");
  const [providerId, setProviderId] = useState("");
  const [agreementId, setAgreementId] = useState("");
  const [reason, setReason] = useState("");
  const [evidence, setEvidence] = useState("");
  const queryKey = ["admin", "chargebacks", "assessments", chargebackId];
  const path = `/admin/payment-disputes/${encodeURIComponent(chargebackId)}/assessments`;

  const { data, isPending, isError, refetch } = useQuery<Assessments>({
    queryKey,
    queryFn: () => api.get(path).then((r) => r.data.data),
    enabled: open,
  });
  const save = useMutation({
    mutationFn: () =>
      api.post(path, {
        responsible,
        reason: reason.trim(),
        evidence: evidence.trim(),
        ...(responsible === "provider"
          ? { providerId, ...(agreementId ? { agreementId } : {}) }
          : {}),
      }),
    onSuccess: () => {
      setReason("");
      setEvidence("");
      return qc.invalidateQueries({ queryKey });
    },
  });

  const providers = data?.providers ?? [];
  const nameOf = (who: string | null) =>
    providers.find((p) => p.id === who)?.name ?? "Name not available";
  const agreements =
    providers.find((p) => p.id === providerId)?.agreements ?? [];
  const ready =
    reason.trim().length >= MIN &&
    evidence.trim().length >= MIN &&
    (responsible !== "provider" || !!providerId);
  const message = (
    save.error as { response?: { data?: { message?: string } } } | null
  )?.response?.data?.message;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (ready && !save.isPending) save.mutate();
  };

  return (
    <div className="space-y-4">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        onClick={() => setOpen((v) => !v)}
        className="text-xs font-bold text-accent underline"
      >
        Who was responsible?
      </button>
      {open && (
        <div id={`${id}-panel`} className="space-y-4">
          {isPending ? (
            <p role="status" className="text-sm text-white/60">
              Loading…
            </p>
          ) : isError ? (
            <div className="space-y-2 text-sm">
              <p role="alert" className="text-red-300">
                Couldn&apos;t load the assessments.
              </p>
              <button
                type="button"
                onClick={() => void refetch()}
                className="font-bold text-white underline"
              >
                Try again
              </button>
            </div>
          ) : (
            <>
              {data.assessments.length === 0 && (
                <p className="text-sm text-white/60">Nobody assessed it yet.</p>
              )}
              <ol className="space-y-3">
                {data.assessments.map((a, i) => (
                  <li
                    key={a.id}
                    className="rounded-xl bg-white/5 p-4 text-sm text-white/80 space-y-1"
                  >
                    <p className="font-bold text-white">
                      {LABEL[a.responsible] ?? a.responsible}
                      {a.providerId && `: ${nameOf(a.providerId)}`}
                      <span className="font-normal text-white/60">
                        {" "}
                        · {day(a.createdAt)}
                        {i > 0 && " · replaced by a newer one"}
                      </span>
                    </p>
                    <p className="whitespace-pre-wrap wrap-break-word">
                      Why: {a.reason}
                    </p>
                    <p className="whitespace-pre-wrap wrap-break-word">
                      Evidence: {a.evidence}
                    </p>
                    {a.providerId && (
                      <p className="text-white/60">
                        {a.agreementId
                          ? "A signed agreement was named."
                          : "No signed agreement was named."}
                      </p>
                    )}
                  </li>
                ))}
              </ol>
              <form onSubmit={submit} className="space-y-3">
                <p className="text-sm text-white/60">
                  This is a record. It takes no money from anyone and changes no
                  payout.
                </p>
                <label className="block space-y-1 text-sm text-white">
                  <span>Responsible</span>
                  <select
                    value={responsible}
                    onChange={(e) =>
                      setResponsible(e.target.value as Responsible)
                    }
                    className={FIELD}
                  >
                    {Object.entries(LABEL).map(([value, label]) => (
                      <option
                        key={value}
                        value={value}
                        disabled={value === "provider" && !providers.length}
                      >
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
                {responsible === "provider" && (
                  <>
                    <label className="block space-y-1 text-sm text-white">
                      <span>Which provider</span>
                      <select
                        required
                        value={providerId}
                        onChange={(e) => {
                          setProviderId(e.target.value);
                          setAgreementId("");
                        }}
                        className={FIELD}
                      >
                        <option value="">Choose one</option>
                        {providers.map((p) => (
                          <option key={p.id} value={p.id}>
                            {nameOf(p.id)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="block space-y-1 text-sm text-white">
                      <span>Signed agreement it relies on (optional)</span>
                      <select
                        value={agreementId}
                        onChange={(e) => setAgreementId(e.target.value)}
                        className={FIELD}
                      >
                        <option value="">None</option>
                        {agreements.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.role}, from {day(a.effectiveAt)}
                          </option>
                        ))}
                      </select>
                    </label>
                  </>
                )}
                {(
                  [
                    ["Why", reason, setReason],
                    ["Evidence you checked", evidence, setEvidence],
                  ] as const
                ).map(([label, value, set]) => (
                  <label
                    key={label}
                    className="block space-y-1 text-sm text-white"
                  >
                    <span>
                      {label} (at least {MIN} characters)
                    </span>
                    <textarea
                      required
                      rows={2}
                      minLength={MIN}
                      maxLength={4000}
                      value={value}
                      onChange={(e) => set(e.target.value)}
                      className={FIELD}
                    />
                  </label>
                ))}
                {save.isError && (
                  <p role="alert" className="text-sm text-red-300">
                    {message ?? "Couldn't save it. Please try again."}
                  </p>
                )}
                <button
                  type="submit"
                  disabled={!ready || save.isPending}
                  className="rounded-xl bg-accent px-5 py-2 text-sm font-bold text-black disabled:opacity-50"
                >
                  {save.isPending ? "Saving…" : "Save assessment"}
                </button>
              </form>
            </>
          )}
        </div>
      )}
    </div>
  );
}
