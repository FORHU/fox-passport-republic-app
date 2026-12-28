"use client";

import Link from "next/link";
import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  acceptMyAgreement,
  fetchMyAgreement,
  declineMyAgreement,
} from "@/shared/api/agreements";
import { AgreementDocument } from "@/shared/components/agreements/AgreementDocument";
import { STATUS } from "@/shared/components/agreements/agreementLabels";

const statusOf = (e: unknown) =>
  (e as { response?: { status?: number } } | null)?.response?.status;

export function FoxerAgreementDetail({ id }: { id: string }) {
  const client = useQueryClient();
  const [accepted, setAccepted] = useState(false);
  const [busy, setBusy] = useState(false);
  const [reason, setReason] = useState("");
  const [failure, setFailure] = useState("");
  const q = useQuery({
    queryKey: ["my-agreements", id],
    queryFn: () => fetchMyAgreement(id),
    staleTime: 0,
  });
  async function act(fn: () => Promise<unknown>) {
    setBusy(true);
    setFailure("");
    try {
      await fn();
      await client.invalidateQueries({ queryKey: ["my-agreements"] });
      await q.refetch();
    } catch (e) {
      if (statusOf(e) === 409) {
        setAccepted(false);
        await q.refetch();
        setFailure(
          "This agreement changed. Please read the current version before responding.",
        );
      } else setFailure("We couldn’t update this agreement. Try again.");
    } finally {
      setBusy(false);
    }
  }
  if (q.isLoading)
    return (
      <main className="mx-auto max-w-3xl px-4 py-8 text-white/60">
        Loading agreement...
      </main>
    );
  if (q.isError || !q.data)
    return (
      <main className="mx-auto max-w-3xl px-4 py-8">
        <p role="alert" className="text-red-300">
          We couldn&apos;t load this agreement.{" "}
          <button onClick={() => void q.refetch()} className="underline">
            Try again
          </button>
        </p>
      </main>
    );
  const a = q.data;
  const canAccept = a.status === "awaiting_acceptance";
  const canDecline = canAccept || a.status === "awaiting_countersignature";
  return (
    <main className="mx-auto max-w-3xl px-4 py-8 space-y-5 text-white">
      <Link
        href="/user/agreements"
        className="text-sm text-white/60 hover:text-white"
      >
        ← My agreements
      </Link>
      <section className="glass-card rounded-2xl border border-white/5 p-5 sm:p-8 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h1 className="text-2xl font-display font-bold">
            FoxPassport agreement
          </h1>
          <span
            className={`rounded-full border px-3 py-1 text-xs ${STATUS[a.status].style}`}
          >
            {STATUS[a.status].label}
          </span>
        </div>
        {a.signBy &&
          (canAccept || a.status === "awaiting_countersignature") && (
            <p className="text-sm text-yellow-200">
              Please respond by{" "}
              {new Date(a.signBy).toLocaleString("en-PH", {
                dateStyle: "medium",
                timeStyle: "short",
                timeZone: "Asia/Manila",
              })}
              .
            </p>
          )}
        {a.contentHash && (
          <a
            className="text-sm font-bold text-accent underline"
            href={`/api/proxy/agreements/${encodeURIComponent(a.id)}/pdf`}
          >
            Download agreement PDF
          </a>
        )}
        <p className="text-xs text-white/50">
          Template version {a.document.templateVersion}
        </p>
        <p className="text-sm text-white/60">
          Review the complete text and terms below. Acceptance records your
          signature against the exact version shown.
        </p>
        <AgreementDocument content={a.document} terms={a.document.terms} />
        {a.signatures.length > 0 && (
          <section>
            <h2 className="font-bold">Signatures</h2>
            <ul className="mt-2 space-y-2 text-sm text-white/70">
              {a.signatures.map((s) => (
                <li key={`${s.capacity}-${s.signedAt}`}>
                  {s.signerName} ·{" "}
                  {s.capacity === "foxer" ? "Foxer" : "Company representative"}{" "}
                  · {new Date(s.signedAt).toLocaleString()} · {s.contentHash}
                </li>
              ))}
            </ul>
          </section>
        )}
        {a.reason && (
          <p className="rounded-xl border border-white/10 bg-white/5 p-3 text-sm">
            FoxPassport&apos;s reason: {a.reason}
          </p>
        )}
        {canDecline && (
          <div className="space-y-3 border-t border-white/10 pt-4">
            {canAccept && (
              <>
                <label className="flex gap-3 text-sm">
                  <input
                    type="checkbox"
                    checked={accepted}
                    onChange={(e) => setAccepted(e.target.checked)}
                  />
                  I agree to this agreement and its terms.
                </label>
                <button
                  disabled={!accepted || busy}
                  onClick={() =>
                    void act(() => acceptMyAgreement(id, a.contentHash ?? ""))
                  }
                  className="rounded-xl bg-accent px-4 py-2.5 font-bold text-black disabled:opacity-40"
                >
                  {busy ? "Saving..." : "Accept and sign"}
                </button>
              </>
            )}
            <label className="block text-sm text-white/70">
              Decline reason (optional)
              <textarea
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                className="mt-2 w-full rounded-xl border border-white/10 bg-white/5 p-3 text-white"
                rows={3}
              />
            </label>
            <button
              disabled={busy}
              onClick={() =>
                void act(() =>
                  declineMyAgreement(id, reason.trim() || undefined),
                )
              }
              className="rounded-xl border border-red-500/40 px-4 py-2.5 font-bold text-red-300 disabled:opacity-40"
            >
              Decline agreement
            </button>
          </div>
        )}
        {failure && (
          <p role="alert" className="text-sm text-red-300">
            {failure}
          </p>
        )}
      </section>
    </main>
  );
}
