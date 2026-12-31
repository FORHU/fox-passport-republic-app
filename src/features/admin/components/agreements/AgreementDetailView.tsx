"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  actOnAgreement,
  fetchAgreement,
  type AgreementAction,
  type AgreementDetail,
  type AgreementStatus,
} from "@/shared/api/agreements";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { hasPermission, type Permission } from "@/shared/lib/permissions";
import {
  AGREEMENTS_KEY,
  KIND_LABEL,
  dateLabel,
  dateTimeLabel,
  eventLabel,
  isWaiting,
  roleName,
} from "@/shared/components/agreements/agreementLabels";
import { ClauseText, TermsList } from "./AgreementText";
import {
  Card,
  DANGER,
  FIELD,
  LABEL,
  LoadError,
  LoadingNote,
  PRIMARY,
  StatusBadge,
} from "./AgreementUi";

const REASON_MAX = 1000;

interface ActionInfo {
  label: string;
  from: AgreementStatus[];
  permission: Permission;
  title: string;
  description: string;
  done: string;
  danger?: boolean;
  /** Asked for, stored in the history and shown to the person. */
  needsReason?: boolean;
}

const ACTIONS: Record<AgreementAction, ActionInfo> = {
  send: {
    label: "Send for acceptance",
    from: ["draft"],
    permission: "agreements:manage",
    title: "Send this agreement?",
    description:
      "The person can then read and accept it. Its text and terms can't be changed after this.",
    done: "Agreement sent",
  },
  countersign: {
    label: "Countersign",
    from: ["awaiting_countersignature"],
    permission: "agreements:countersign",
    title: "Countersign this agreement?",
    description:
      "You sign as an authorized representative of the company operating FoxPassport. The agreement becomes active. Your name and the time are recorded and can't be removed.",
    done: "Agreement countersigned",
  },
  withdraw: {
    label: "Withdraw",
    from: ["draft", "awaiting_acceptance", "awaiting_countersignature"],
    permission: "agreements:manage",
    title: "Withdraw this agreement?",
    description:
      "It can't be signed any more. To continue, a new one has to be prepared.",
    done: "Agreement withdrawn",
    danger: true,
    needsReason: true,
  },
  terminate: {
    label: "Terminate",
    from: ["active"],
    permission: "agreements:manage",
    title: "Terminate this agreement?",
    description: "It stops being active now. This can't be undone.",
    done: "Agreement terminated",
    danger: true,
    needsReason: true,
  },
};

const statusOf = (error: unknown) =>
  (error as { response?: { status?: number } } | null)?.response?.status;

/** One agreement: its terms, text, signatures and history, and what's next. */
export function AgreementDetailView({ id }: { id: string }) {
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [...AGREEMENTS_KEY, "detail", id],
    queryFn: () => fetchAgreement(id),
    // What is signed here has to be what the API holds now.
    staleTime: 0,
  });

  return (
    <div className="space-y-6">
      <Link
        href="/admin/agreements"
        className="inline-flex items-center gap-1.5 text-sm font-bold text-white/60 hover:text-white"
      >
        <span aria-hidden className="material-symbols-outlined text-[18px]">
          arrow_back
        </span>
        All agreements
      </Link>
      {isLoading ? (
        <LoadingNote>Loading the agreement...</LoadingNote>
      ) : isError || !data ? (
        <LoadError error={error} what="this agreement" onRetry={refetch} />
      ) : (
        <Detail agreement={data} />
      )}
    </div>
  );
}

function Detail({ agreement: a }: { agreement: AgreementDetail }) {
  const name = a.document.partyName ?? a.person?.name ?? "Deleted account";
  return (
    <>
      <section className="glass-card rounded-[2rem] border border-white/5 p-5 sm:p-8 space-y-5">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-display font-bold text-white break-words min-w-0">
              {name}
            </h1>
            <StatusBadge status={a.status} />
          </div>
          {a.person && !a.person.deletedAt && (
            <p className="text-sm text-white/50 mt-1 break-all">
              {a.person.email}
            </p>
          )}
          {a.person?.deletedAt && (
            <p className="text-sm text-yellow-300 mt-1">
              This person&apos;s account was deleted.
            </p>
          )}
        </div>
        <dl className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Fact label="Role">{roleName(a.role)}</Fact>
          <Fact label="Kind">{KIND_LABEL[a.kind]}</Fact>
          <Fact label="Template version">{a.document.templateVersion}</Fact>
          <Fact label="Starts">{dateLabel(a.effectiveAt)}</Fact>
          <Fact label="Last day">
            {a.expiresAt ? dateLabel(a.expiresAt) : "No end date"}
          </Fact>
          {a.signBy && isWaiting(a.status) && (
            <Fact label="Sign by">{dateTimeLabel(a.signBy)}</Fact>
          )}
        </dl>
        {a.contentHash && (
          <a
            className="inline-flex rounded-xl border border-white/10 bg-white/5 px-4 py-2.5 text-sm font-bold text-white hover:bg-white/10"
            href={`/api/proxy/admin/agreements/${encodeURIComponent(a.id)}/pdf`}
          >
            Download agreement PDF
          </a>
        )}
        <Actions agreement={a} name={name} />
      </section>

      <Card title="Commercial terms">
        <TermsList content={a.document} terms={a.document.terms} />
      </Card>
      <Card title="Agreement text">
        <ClauseText content={a.document} />
      </Card>
      <Card title="Signatures">
        {a.signatures.length === 0 ? (
          <p className="text-sm text-white/50">Nobody has signed yet.</p>
        ) : (
          <ul className="space-y-4">
            {a.signatures.map((s) => (
              <li key={s.id} className="text-sm">
                <p className="font-bold text-white break-words">
                  {s.signerName}
                </p>
                <p className="text-white/50">
                  {s.capacity === "foxer"
                    ? "Foxer"
                    : "Authorized representative of the company"}{" "}
                  · {dateTimeLabel(s.signedAt)}
                </p>
                <p className="mt-1 text-xs text-white/50 font-mono break-all">
                  SHA-256 {s.contentHash}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
      <Card title="History">
        <ol className="space-y-3">
          {a.events.map((e) => (
            <li key={e.id} className="text-sm">
              <p className="text-white">{eventLabel(e.toStatus)}</p>
              <p className="text-xs text-white/50 break-words">
                {dateTimeLabel(e.createdAt)} ·{" "}
                {e.actorId ? (e.actorName ?? "Deleted account") : "System"}
              </p>
              {e.reason && (
                <p className="text-xs text-white/70 whitespace-pre-wrap break-words">
                  Reason: {e.reason}
                </p>
              )}
            </li>
          ))}
        </ol>
      </Card>
    </>
  );
}

function Fact({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-white/50">{label}</dt>
      <dd className="text-sm text-white break-words">{children}</dd>
    </div>
  );
}

function Actions({
  agreement,
  name,
}: {
  agreement: AgreementDetail;
  name: string;
}) {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();
  const [asking, setAsking] = useState<AgreementAction | null>(null);
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  /** Inside the dialog: it can be put right there. */
  const [dialogError, setDialogError] = useState<string | null>(null);
  /** On the page: the agreement had moved on, and was loaded again. */
  const [conflict, setConflict] = useState<string | null>(null);

  // The API refuses it too; an admin can't act for the company on their own.
  const own = !!user && agreement.userId === (user.userId ?? user.id);
  const available = (
    Object.entries(ACTIONS) as [AgreementAction, ActionInfo][]
  ).filter(
    ([, info]) =>
      info.from.includes(agreement.status) &&
      hasPermission(user, info.permission),
  );
  const info = asking ? ACTIONS[asking] : null;

  const run = async () => {
    if (!asking || !info) return;
    const why = reason.trim();
    if (info.needsReason && !why) {
      setDialogError("Write a reason first.");
      throw new Error("reason missing");
    }
    setDialogError(null);
    try {
      await actOnAgreement(
        agreement.id,
        asking,
        info.needsReason ? why : undefined,
      );
      toast.success(info.done);
    } catch (e) {
      const message = getApiErrorMessage(
        e,
        "That didn't work. Try again in a moment.",
      );
      if (statusOf(e) !== 409) {
        setDialogError(message);
        throw e; // Keeps the dialog open.
      }
      setConflict(message);
    }
    await qc.invalidateQueries({ queryKey: AGREEMENTS_KEY });
  };

  return (
    <div className="space-y-4">
      {conflict && (
        <InlineAlert tone="error" title="Nothing was changed">
          {conflict}
        </InlineAlert>
      )}
      {own ? (
        <InlineAlert tone="info">
          This is your own agreement, so another admin has to act on it for
          FoxPassport.
        </InlineAlert>
      ) : (
        available.length > 0 && (
          <div className="flex flex-col sm:flex-row flex-wrap gap-2">
            {available.map(([action, a]) => (
              <button
                key={action}
                type="button"
                className={a.danger ? DANGER : PRIMARY}
                onClick={() => {
                  setAsking(action);
                  setReason("");
                  setDialogError(null);
                  setConflict(null);
                  setOpen(true);
                }}
              >
                {a.label}
              </button>
            ))}
          </div>
        )
      )}
      {info && (
        <ConfirmDialog
          open={open}
          onOpenChange={setOpen}
          title={info.title}
          description={`${name}, ${roleName(agreement.role)}. ${info.description}`}
          confirmLabel={info.label}
          tone={info.danger ? "danger" : "default"}
          onConfirm={run}
        >
          {info.needsReason && (
            <label className="block">
              <span className={LABEL}>Reason (the person can read this)</span>
              <textarea
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                maxLength={REASON_MAX}
                rows={3}
                aria-required
                className={FIELD}
              />
            </label>
          )}
          {dialogError && (
            <InlineAlert tone="error" className="mt-3">
              {dialogError}
            </InlineAlert>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
