"use client";

import { useState } from "react";
import Link from "next/link";
import { keepPreviousData, useQuery } from "@tanstack/react-query";
import {
  AGREEMENT_ROLES,
  AGREEMENT_STATUSES,
  fetchAgreements,
  type AgreementRole,
  type AgreementStatus,
} from "@/shared/api/agreements";
import { AdminListPager } from "../AdminListPager";
import {
  AGREEMENTS_KEY,
  KIND_LABEL,
  STATUS,
  agreementHref,
  dateLabel,
  isWaiting,
  roleName,
} from "@/shared/components/agreements/agreementLabels";
import {
  EmptyNote,
  FIELD,
  LABEL,
  LoadError,
  LoadingNote,
  PRIMARY,
  StatusBadge,
} from "./AgreementUi";

/** Every agreement, by role and state. */
export function AgreementList({ onPrepare }: { onPrepare?: () => void }) {
  const [role, setRole] = useState<AgreementRole | "">("");
  const [status, setStatus] = useState<AgreementStatus | "">("");
  const [page, setPage] = useState(1);
  const { data, isLoading, isFetching, isError, error, refetch } = useQuery({
    queryKey: [...AGREEMENTS_KEY, "list", role, status, page],
    queryFn: () =>
      fetchAgreements({
        page,
        limit: 20,
        ...(role ? { role } : {}),
        ...(status ? { status } : {}),
      }),
    placeholderData: keepPreviousData,
  });

  return (
    <section className="glass-card rounded-[2rem] border border-white/5 overflow-hidden">
      <div className="px-5 sm:px-8 py-6 border-b border-white/5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-2xl font-display font-bold text-white">
              Agreements
            </h1>
            <p className="text-sm text-white/50 mt-1">
              Between Foxers and the company operating FoxPassport.
            </p>
          </div>
          {onPrepare && (
            <button type="button" onClick={onPrepare} className={PRIMARY}>
              Prepare agreement
            </button>
          )}
        </div>
        <div className="grid sm:grid-cols-2 gap-3 max-w-xl">
          <label>
            <span className={LABEL}>Role</span>
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value as AgreementRole | "");
                setPage(1);
              }}
              className={FIELD}
            >
              <option className="bg-surface" value="">
                All roles
              </option>
              {AGREEMENT_ROLES.map((r) => (
                <option className="bg-surface" key={r} value={r}>
                  {roleName(r)}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span className={LABEL}>State</span>
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value as AgreementStatus | "");
                setPage(1);
              }}
              className={FIELD}
            >
              <option className="bg-surface" value="">
                All states
              </option>
              {AGREEMENT_STATUSES.map((s) => (
                <option className="bg-surface" key={s} value={s}>
                  {STATUS[s].label}
                </option>
              ))}
            </select>
          </label>
        </div>
      </div>

      {isLoading ? (
        <LoadingNote>Loading agreements...</LoadingNote>
      ) : isError ? (
        <LoadError error={error} what="the agreements" onRetry={refetch} />
      ) : !data || data.items.length === 0 ? (
        <EmptyNote>
          {role || status
            ? "No agreements match these filters."
            : "No agreements yet."}
        </EmptyNote>
      ) : (
        <ul className="divide-y divide-white/5">
          {data.items.map((a) => (
            <li key={a.id}>
              <Link
                href={agreementHref(a.id)}
                className="block px-5 sm:px-8 py-5 space-y-1.5 hover:bg-white/[0.03] focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
              >
                <span className="flex flex-wrap items-center gap-2">
                  <span className="text-base font-bold text-white break-words min-w-0">
                    {a.person?.name ?? "Deleted account"}
                  </span>
                  <StatusBadge status={a.status} />
                </span>
                {a.person && !a.person.deletedAt && (
                  <span className="block text-sm text-white/50 break-all">
                    {a.person.email}
                  </span>
                )}
                <span className="block text-xs text-white/50">
                  {roleName(a.role)} · {KIND_LABEL[a.kind]} · template version{" "}
                  {a.templateVersion.version} · from {dateLabel(a.effectiveAt)}
                  {a.expiresAt && ` to ${dateLabel(a.expiresAt)}`}
                </span>
                {a.signBy && isWaiting(a.status) && (
                  <span className="block text-xs text-yellow-300">
                    Both sides must sign by {dateLabel(a.signBy)}
                  </span>
                )}
              </Link>
            </li>
          ))}
        </ul>
      )}

      {data && (
        <AdminListPager
          page={data.page}
          totalPages={data.totalPages}
          busy={isFetching}
          label="agreements"
          onPage={setPage}
        />
      )}
    </section>
  );
}
