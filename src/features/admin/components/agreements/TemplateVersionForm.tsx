"use client";

import { useState, type FormEvent } from "react";
import {
  TERM_TYPES,
  type Clause,
  type TemplateContent,
  type TermDefinition,
  type TermType,
} from "@/shared/api/agreements";
import { useConfirm } from "@/shared/components/ui/ConfirmDialog";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { TextField } from "@/shared/components/ui/TextField";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { TERM_TYPE_LABEL } from "@/shared/components/agreements/agreementLabels";
import { Card, DANGER, FIELD, LABEL, PRIMARY, SECONDARY } from "./AgreementUi";

/** `rowId` keeps React's rows apart while their keys are being typed. */
type Row<T> = T & { rowId: number };
let nextRowId = 0;
const row = <T,>(value: T): Row<T> => ({ ...value, rowId: nextRowId++ });
const plain = <T,>({ rowId: _rowId, ...value }: Row<T>) => value;

const patchRow = <T,>(rows: Row<T>[], rowId: number, patch: Partial<T>) =>
  rows.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r));

const CLAUSE_KEY = /^[a-z][a-z0-9_]{1,59}$/;
const TERM_KEY = /^[a-z][a-zA-Z0-9]{1,59}$/;

/** What stops a save here; the API checks all of it again. */
function problems(content: TemplateContent): string | null {
  const { title, clauses, termsDefinition } = content;
  if (!title) return "Write a title.";
  if (clauses.length === 0) return "Add at least one clause.";
  if (clauses.some((c) => !c.heading || !c.body)) {
    return "Every clause needs a heading and text.";
  }
  if (clauses.some((c) => !CLAUSE_KEY.test(c.key))) {
    return "A clause key uses small letters, numbers and underscores, like refund_liability.";
  }
  if (termsDefinition.some((t) => !t.label)) return "Every term needs a name.";
  if (termsDefinition.some((t) => !TERM_KEY.test(t.key))) {
    return "A term key uses letters and numbers and starts with a small letter, like payoutDays.";
  }
  const repeated = (keys: string[]) => new Set(keys).size !== keys.length;
  if (
    repeated(clauses.map((c) => c.key)) ||
    repeated(termsDefinition.map((t) => t.key))
  ) {
    return "Two clauses or two terms have the same key.";
  }
  return null;
}

/** The text of a draft and the commercial terms it asks for. */
export function TemplateVersionForm({
  heading,
  initial,
  onSave,
  onCancel,
}: {
  heading: string;
  initial: TemplateContent;
  /** Rejects with the API's error when it was not saved. */
  onSave: (content: TemplateContent) => Promise<void>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState(initial.title);
  const [clauses, setClauses] = useState(() =>
    initial.clauses.map((c) => row<Clause>(c)),
  );
  const [terms, setTerms] = useState(() =>
    initial.termsDefinition.map((t) => row<TermDefinition>(t)),
  );
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const { confirm, dialog } = useConfirm();

  const content = (): TemplateContent => ({
    title: title.trim(),
    clauses: clauses.map(plain).map((c) => ({
      key: c.key.trim(),
      heading: c.heading.trim(),
      body: c.body.trim(),
    })),
    termsDefinition: terms.map(plain).map((t) => ({
      key: t.key.trim(),
      label: t.label.trim(),
      type: t.type,
      required: t.required,
      ...(t.type === "date" && t.after ? { after: t.after } : {}),
    })),
  });

  const [saved] = useState(() => JSON.stringify(content()));

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const value = content();
    const problem = problems(value);
    setFailure(problem);
    if (problem) return;
    setSaving(true);
    try {
      await onSave(value);
    } catch (err) {
      setFailure(
        getApiErrorMessage(err, "Couldn't save the draft. Try again."),
      );
      setSaving(false);
    }
  };

  const cancel = async () => {
    const unsaved = JSON.stringify(content()) !== saved;
    if (
      unsaved &&
      !(await confirm({
        title: "Leave without saving?",
        description: "Your changes to this draft will be lost.",
        confirmLabel: "Leave",
        cancelLabel: "Keep editing",
        tone: "danger",
      }))
    ) {
      return;
    }
    onCancel();
  };

  const moveClause = (index: number, by: 1 | -1) =>
    setClauses((rows) => {
      const next = [...rows];
      [next[index], next[index + by]] = [next[index + by], next[index]];
      return next;
    });

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <h1 className="text-2xl font-display font-bold text-white">{heading}</h1>
      <TextField
        label="Title"
        required
        maxLength={200}
        value={title}
        onChange={(e) => setTitle(e.target.value)}
      />

      <Card title="Clauses">
        <ol className="space-y-6">
          {clauses.map((c, i) => (
            <li key={c.rowId}>
              <fieldset className="space-y-4">
                <legend className="text-xs font-bold text-white/60 mb-3">
                  Clause {i + 1}
                </legend>
                <div className="grid sm:grid-cols-2 gap-4">
                  <TextField
                    label="Heading"
                    required
                    maxLength={200}
                    value={c.heading}
                    onChange={(e) =>
                      setClauses((r) =>
                        patchRow(r, c.rowId, { heading: e.target.value }),
                      )
                    }
                  />
                  <TextField
                    label="Key"
                    required
                    maxLength={60}
                    hint="Publishing looks for required clauses by this"
                    value={c.key}
                    onChange={(e) =>
                      setClauses((r) =>
                        patchRow(r, c.rowId, { key: e.target.value }),
                      )
                    }
                  />
                </div>
                <label className="block">
                  <span className={LABEL}>Text</span>
                  <textarea
                    rows={6}
                    maxLength={20000}
                    aria-required
                    value={c.body}
                    onChange={(e) =>
                      setClauses((r) =>
                        patchRow(r, c.rowId, { body: e.target.value }),
                      )
                    }
                    className={`${FIELD} leading-relaxed`}
                  />
                </label>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={i === 0}
                    aria-label={`Move clause ${i + 1} up`}
                    onClick={() => moveClause(i, -1)}
                    className={SECONDARY}
                  >
                    Move up
                  </button>
                  <button
                    type="button"
                    disabled={i === clauses.length - 1}
                    aria-label={`Move clause ${i + 1} down`}
                    onClick={() => moveClause(i, 1)}
                    className={SECONDARY}
                  >
                    Move down
                  </button>
                  <button
                    type="button"
                    aria-label={`Remove clause ${i + 1}`}
                    onClick={() =>
                      setClauses((r) => r.filter((x) => x.rowId !== c.rowId))
                    }
                    className={DANGER}
                  >
                    Remove
                  </button>
                </div>
              </fieldset>
            </li>
          ))}
        </ol>
        <button
          type="button"
          onClick={() =>
            setClauses((r) => [...r, row({ key: "", heading: "", body: "" })])
          }
          className={`${SECONDARY} mt-6`}
        >
          Add clause
        </button>
      </Card>

      <Card title="Commercial terms to fill in for each person">
        <ol className="space-y-6">
          {terms.map((t, i) => {
            const patch = (value: Partial<TermDefinition>) =>
              setTerms((r) => patchRow(r, t.rowId, value));
            return (
              <li key={t.rowId}>
                <fieldset className="space-y-4">
                  <legend className="text-xs font-bold text-white/60 mb-3">
                    Term {i + 1}
                  </legend>
                  <div className="grid sm:grid-cols-2 gap-4">
                    <TextField
                      label="Name"
                      required
                      maxLength={120}
                      value={t.label}
                      onChange={(e) => patch({ label: e.target.value })}
                    />
                    <TextField
                      label="Key"
                      required
                      maxLength={60}
                      hint="Publishing looks for required terms by this"
                      value={t.key}
                      onChange={(e) => patch({ key: e.target.value })}
                    />
                    <label className="block">
                      <span className={LABEL}>Kind</span>
                      <select
                        value={t.type}
                        onChange={(e) =>
                          patch({
                            type: e.target.value as TermType,
                            after: undefined,
                          })
                        }
                        className={FIELD}
                      >
                        {TERM_TYPES.map((type) => (
                          <option
                            className="bg-surface"
                            key={type}
                            value={type}
                          >
                            {TERM_TYPE_LABEL[type]}
                          </option>
                        ))}
                      </select>
                    </label>
                    {t.type === "date" && (
                      <label className="block">
                        <span className={LABEL}>Must come after</span>
                        <select
                          value={t.after ?? ""}
                          onChange={(e) =>
                            patch({ after: e.target.value || undefined })
                          }
                          className={FIELD}
                        >
                          <option className="bg-surface" value="">
                            No rule
                          </option>
                          {terms
                            .filter(
                              (o) =>
                                o.type === "date" &&
                                o.rowId !== t.rowId &&
                                o.key,
                            )
                            .map((o) => (
                              <option
                                className="bg-surface"
                                key={o.rowId}
                                value={o.key}
                              >
                                {o.label || o.key}
                              </option>
                            ))}
                        </select>
                      </label>
                    )}
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <label className="flex items-center gap-2 text-sm text-white/80">
                      <input
                        type="checkbox"
                        checked={t.required}
                        onChange={(e) => patch({ required: e.target.checked })}
                        className="accent-accent h-4 w-4"
                      />
                      Required
                    </label>
                    <button
                      type="button"
                      aria-label={`Remove term ${i + 1}`}
                      onClick={() =>
                        setTerms((r) => r.filter((x) => x.rowId !== t.rowId))
                      }
                      className={DANGER}
                    >
                      Remove
                    </button>
                  </div>
                </fieldset>
              </li>
            );
          })}
        </ol>
        <button
          type="button"
          onClick={() =>
            setTerms((r) => [
              ...r,
              row<TermDefinition>({
                key: "",
                label: "",
                type: "percentage",
                required: true,
              }),
            ])
          }
          className={`${SECONDARY} mt-6`}
        >
          Add term
        </button>
      </Card>

      {failure && <InlineAlert tone="error">{failure}</InlineAlert>}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button
          type="button"
          onClick={cancel}
          disabled={saving}
          className={SECONDARY}
        >
          Cancel
        </button>
        <button type="submit" disabled={saving} className={PRIMARY}>
          {saving ? "Saving..." : "Save draft"}
        </button>
      </div>
      {dialog}
    </form>
  );
}
