"use client";

import { useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  AGREEMENT_ROLES,
  createTemplateVersion,
  fetchTemplateVersions,
  publishTemplateVersion,
  updateTemplateVersion,
  type AgreementRole,
  type TemplateContent,
  type TemplateVersion,
} from "@/shared/api/agreements";
import { ConfirmDialog } from "@/shared/components/ui/ConfirmDialog";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { AGREEMENTS_KEY, dateLabel, roleName } from "./agreementLabels";
import { ClauseText, TermsList } from "./AgreementText";
import {
  Badge,
  Card,
  EmptyNote,
  FIELD,
  LABEL,
  LoadError,
  LoadingNote,
  PRIMARY,
  SECONDARY,
} from "./AgreementUi";
import { TemplateVersionForm } from "./TemplateVersionForm";

const VERSION_STATUS: Record<
  TemplateVersion["status"],
  { label: string; style: string }
> = {
  draft: {
    label: "Draft",
    style: "bg-yellow-500/10 text-yellow-300 border-yellow-500/20",
  },
  published: {
    label: "Published",
    style: "bg-green-500/10 text-green-400 border-green-500/20",
  },
  retired: {
    label: "Retired",
    style: "bg-white/5 text-white/60 border-white/10",
  },
};

const EMPTY: TemplateContent = { title: "", clauses: [], termsDefinition: [] };

const contentOf = (v: TemplateVersion): TemplateContent => ({
  title: v.title,
  clauses: v.clauses,
  termsDefinition: v.termsDefinition,
});

/** The standard text for each role. Publishing one retires the one before. */
export function TemplateVersions() {
  const qc = useQueryClient();
  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: [...AGREEMENTS_KEY, "versions"],
    queryFn: fetchTemplateVersions,
  });
  const [role, setRole] = useState<AgreementRole>("eventFoxer");
  const [openId, setOpenId] = useState<string | null>(null);
  /** An existing draft, or null for one written from scratch. */
  const [editing, setEditing] = useState<{
    version: TemplateVersion | null;
  } | null>(null);
  const [publishing, setPublishing] = useState<TemplateVersion | null>(null);
  const [publishOpen, setPublishOpen] = useState(false);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [failure, setFailure] = useState<string | null>(null);

  const refresh = () => qc.invalidateQueries({ queryKey: AGREEMENTS_KEY });

  const createDraft = async (content?: TemplateContent) => {
    setBusy(true);
    setFailure(null);
    try {
      const made = await createTemplateVersion(role, content);
      toast.success(`Draft version ${made.version} created`);
      setOpenId(made.id);
      await refresh();
    } catch (e) {
      setFailure(
        getApiErrorMessage(e, "Couldn't create the draft. Try again."),
      );
    } finally {
      setBusy(false);
    }
  };

  const publish = async () => {
    if (!publishing) return;
    setPublishError(null);
    try {
      await publishTemplateVersion(publishing.id);
    } catch (e) {
      setPublishError(
        getApiErrorMessage(e, "Couldn't publish this version. Try again."),
      );
      throw e; // Keeps the dialog open.
    }
    toast.success("Version published");
    await refresh();
  };

  if (editing) {
    const { version } = editing;
    return (
      <TemplateVersionForm
        heading={
          version
            ? `Edit ${roleName(version.template.role)} draft, version ${version.version}`
            : `New ${roleName(role)} draft`
        }
        initial={version ? contentOf(version) : EMPTY}
        onCancel={() => setEditing(null)}
        onSave={async (content) => {
          if (version) await updateTemplateVersion(version.id, content);
          else await createTemplateVersion(role, content);
          toast.success("Draft saved");
          await refresh();
          setEditing(null);
        }}
      />
    );
  }

  const versions = (data ?? []).filter((v) => v.template.role === role);

  return (
    <div className="space-y-6">
      <Card title="Agreement templates">
        <div className="flex flex-col lg:flex-row lg:items-end gap-4">
          <label className="block lg:w-64">
            <span className={LABEL}>Role</span>
            <select
              value={role}
              onChange={(e) => {
                setRole(e.target.value as AgreementRole);
                setFailure(null);
              }}
              className={FIELD}
            >
              {AGREEMENT_ROLES.map((r) => (
                <option className="bg-surface" key={r} value={r}>
                  {roleName(r)}
                </option>
              ))}
            </select>
          </label>
          <div className="flex flex-col sm:flex-row gap-2">
            {/* The only role the API has a standard text for. */}
            {role === "eventFoxer" && (
              <button
                type="button"
                disabled={busy}
                onClick={() => createDraft()}
                className={PRIMARY}
              >
                New from the standard draft
              </button>
            )}
            <button
              type="button"
              disabled={busy}
              onClick={() => setEditing({ version: null })}
              className={SECONDARY}
            >
              Write a new draft
            </button>
          </div>
        </div>
        {failure && (
          <InlineAlert tone="error" className="mt-4">
            {failure}
          </InlineAlert>
        )}
      </Card>

      {isLoading ? (
        <LoadingNote>Loading templates...</LoadingNote>
      ) : isError ? (
        <LoadError error={error} what="the templates" onRetry={refetch} />
      ) : versions.length === 0 ? (
        <EmptyNote>No {roleName(role)} template yet.</EmptyNote>
      ) : (
        <ul className="space-y-3">
          {versions.map((v) => {
            const status = VERSION_STATUS[v.status];
            const shown = openId === v.id;
            return (
              <li
                key={v.id}
                className="glass-card rounded-2xl border border-white/5 p-5 space-y-4"
              >
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-base font-bold text-white">
                    Version {v.version}
                  </h3>
                  <Badge style={status.style}>{status.label}</Badge>
                </div>
                <p className="text-sm text-white/70 break-words">{v.title}</p>
                <p className="text-xs text-white/50">
                  {v.clauses.length} clauses ·{" "}
                  {v.publishedAt
                    ? `published ${dateLabel(v.publishedAt)}`
                    : `changed ${dateLabel(v.updatedAt)}`}
                </p>
                <div className="flex flex-col sm:flex-row flex-wrap gap-2">
                  <button
                    type="button"
                    aria-expanded={shown}
                    aria-label={`${shown ? "Hide" : "Read"} version ${v.version}`}
                    onClick={() => setOpenId(shown ? null : v.id)}
                    className={SECONDARY}
                  >
                    {shown ? "Hide text" : "Read"}
                  </button>
                  {v.status === "draft" && (
                    <>
                      <button
                        type="button"
                        aria-label={`Edit version ${v.version}`}
                        onClick={() => setEditing({ version: v })}
                        className={SECONDARY}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        aria-label={`Publish version ${v.version}`}
                        onClick={() => {
                          setPublishing(v);
                          setPublishError(null);
                          setPublishOpen(true);
                        }}
                        className={PRIMARY}
                      >
                        Publish
                      </button>
                    </>
                  )}
                  {v.status !== "draft" && (
                    <button
                      type="button"
                      disabled={busy}
                      aria-label={`Copy version ${v.version} to a new draft`}
                      onClick={() => createDraft(contentOf(v))}
                      className={SECONDARY}
                    >
                      Copy to a new draft
                    </button>
                  )}
                </div>
                {shown && (
                  <div className="border-t border-white/5 pt-4 space-y-6">
                    <ClauseText content={v} />
                    <div>
                      <h4 className="text-sm font-bold text-white mb-1">
                        Commercial terms
                      </h4>
                      <TermsList content={v} />
                    </div>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {publishing && (
        <ConfirmDialog
          open={publishOpen}
          onOpenChange={setPublishOpen}
          title={`Publish version ${publishing.version}?`}
          description={`New ${roleName(publishing.template.role)} agreements will use it, and the version published now is retired. A published version can't be changed or deleted.`}
          confirmLabel="Publish"
          onConfirm={publish}
        >
          {publishError && (
            <InlineAlert tone="error">{publishError}</InlineAlert>
          )}
        </ConfirmDialog>
      )}
    </div>
  );
}
