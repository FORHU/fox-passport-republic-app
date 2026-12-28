"use client";

import { useEffect, useId, useState, type FormEvent } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/shared/lib/axios";
import {
  AGREEMENT_ROLES,
  fetchTemplateVersions,
  prepareAgreement,
  type AgreementRole,
  type TermDefinition,
  type Terms,
} from "@/shared/api/agreements";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { InlineAlert } from "@/shared/components/ui/InlineAlert";
import { TextField } from "@/shared/components/ui/TextField";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import {
  AGREEMENTS_KEY,
  endOfDay,
  roleName,
  startOfDay,
} from "@/shared/components/agreements/agreementLabels";
import {
  Card,
  FIELD,
  LABEL,
  LoadError,
  LoadingNote,
  PRIMARY,
  SECONDARY,
} from "./AgreementUi";

interface Person {
  id: string;
  name: string;
  email: string;
}

const HINT: Partial<Record<TermDefinition["type"], string>> = {
  percentage: "From 0 to 100, up to 2 decimals",
  money: "Up to 2 decimals, for example 1500.00",
  integer: "A whole number, 0 or more",
};

/** Catches slips before sending; the API checks every term again. */
function termProblem(term: TermDefinition, value: string): string | null {
  if (!value) return term.required ? "This is required." : null;
  switch (term.type) {
    case "percentage":
      return /^\d{1,3}(\.\d{1,2})?$/.test(value) && Number(value) <= 100
        ? null
        : "Enter a percentage from 0 to 100.";
    case "money":
      return /^\d{1,10}(\.\d{1,2})?$/.test(value)
        ? null
        : "Enter an amount like 1500.00.";
    case "integer":
      return /^\d{1,9}$/.test(value) ? null : "Enter a whole number.";
    default:
      return null;
  }
}

/** A draft agreement for one person, on the role's published template. */
export function PrepareAgreementForm({
  onCancel,
  onPrepared,
}: {
  onCancel: () => void;
  onPrepared: (id: string) => void;
}) {
  const qc = useQueryClient();
  const versions = useQuery({
    queryKey: [...AGREEMENTS_KEY, "versions"],
    queryFn: fetchTemplateVersions,
  });
  const [person, setPerson] = useState<Person | null>(null);
  const [role, setRole] = useState<AgreementRole | "">("");
  const [values, setValues] = useState<Record<string, string>>({});
  const [starts, setStarts] = useState("");
  const [lastDay, setLastDay] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  const published = (versions.data ?? []).filter(
    (v) => v.status === "published",
  );
  const version = published.find((v) => v.template.role === role);
  const definition = version?.termsDefinition ?? [];

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (saving) return;
    const found: Record<string, string> = {};
    if (!person) found.person = "Choose a person.";
    if (!version) found.role = "Choose a role.";
    if (!starts) found.starts = "Choose the first day.";
    if (starts && lastDay && lastDay < starts) {
      found.lastDay = "The last day can't be before the first.";
    }
    const terms: Terms = {};
    for (const term of definition) {
      const value = (values[term.key] ?? "").trim();
      const problem = termProblem(term, value);
      if (problem) found[`term.${term.key}`] = problem;
      else if (value) {
        terms[term.key] = term.type === "integer" ? Number(value) : value;
      }
    }
    setErrors(found);
    setFailure(null);
    if (Object.keys(found).length > 0 || !person || !version) {
      setFailure("Check the marked fields.");
      return;
    }
    setSaving(true);
    try {
      const { id } = await prepareAgreement({
        userId: person.id,
        role: version.template.role,
        terms,
        effectiveAt: startOfDay(starts),
        expiresAt: lastDay ? endOfDay(lastDay) : null,
      });
      toast.success("Agreement prepared as a draft");
      qc.invalidateQueries({ queryKey: AGREEMENTS_KEY });
      onPrepared(id);
    } catch (err) {
      setFailure(
        getApiErrorMessage(err, "Couldn't prepare the agreement. Try again."),
      );
      setSaving(false);
    }
  };

  if (versions.isLoading) {
    return <LoadingNote>Loading templates...</LoadingNote>;
  }
  if (versions.isError) {
    return (
      <LoadError
        error={versions.error}
        what="the templates"
        onRetry={versions.refetch}
      />
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-6">
      <h1 className="text-2xl font-display font-bold text-white">
        Prepare an agreement
      </h1>
      {published.length === 0 && (
        <InlineAlert tone="warning">
          No template is published yet. Publish one under Templates first.
        </InlineAlert>
      )}
      <Card title="Who it is for">
        <div className="space-y-5">
          <PersonPicker
            value={person}
            onChange={setPerson}
            error={errors.person}
          />
          <label className="block">
            <span className={LABEL}>Role</span>
            <select
              value={role}
              aria-required
              aria-invalid={errors.role ? true : undefined}
              onChange={(e) => {
                setRole(e.target.value as AgreementRole | "");
                // Another role asks for other terms.
                setValues({});
                setErrors({});
              }}
              className={FIELD}
            >
              <option className="bg-surface" value="">
                Choose a role
              </option>
              {AGREEMENT_ROLES.map((r) => {
                const has = published.some((v) => v.template.role === r);
                return (
                  <option
                    className="bg-surface"
                    key={r}
                    value={r}
                    disabled={!has}
                  >
                    {roleName(r)}
                    {has ? "" : " (no published template)"}
                  </option>
                );
              })}
            </select>
            {errors.role && (
              <span className="block mt-1.5 text-xs text-red-400">
                {errors.role}
              </span>
            )}
          </label>
        </div>
      </Card>

      {version && (
        <Card title={`Commercial terms (template version ${version.version})`}>
          <div className="grid sm:grid-cols-2 gap-5">
            {definition.map((t) => (
              <TextField
                key={t.key}
                label={t.required ? t.label : `${t.label} (optional)`}
                required={t.required}
                type={t.type === "date" ? "date" : "text"}
                style={{ colorScheme: "dark" }}
                inputMode={
                  t.type === "integer"
                    ? "numeric"
                    : t.type === "percentage" || t.type === "money"
                      ? "decimal"
                      : undefined
                }
                maxLength={t.type === "text" ? 2000 : undefined}
                hint={HINT[t.type]}
                value={values[t.key] ?? ""}
                error={errors[`term.${t.key}`]}
                onChange={(e) =>
                  setValues((v) => ({ ...v, [t.key]: e.target.value }))
                }
              />
            ))}
          </div>
        </Card>
      )}

      <Card title="Dates (Philippine time)">
        <div className="grid sm:grid-cols-2 gap-5">
          <TextField
            label="First day"
            required
            type="date"
            style={{ colorScheme: "dark" }}
            value={starts}
            error={errors.starts}
            onChange={(e) => setStarts(e.target.value)}
          />
          <TextField
            label="Last day (optional)"
            type="date"
            style={{ colorScheme: "dark" }}
            value={lastDay}
            hint="Leave empty for no end date"
            error={errors.lastDay}
            onChange={(e) => setLastDay(e.target.value)}
          />
        </div>
      </Card>

      {failure && <InlineAlert tone="error">{failure}</InlineAlert>}
      <div className="flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
        <button
          type="button"
          onClick={onCancel}
          disabled={saving}
          className={SECONDARY}
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving || published.length === 0}
          className={PRIMARY}
        >
          {saving ? "Preparing..." : "Prepare as draft"}
        </button>
      </div>
    </form>
  );
}

/** Finds a person by name or email. The admin themself is left out. */
function PersonPicker({
  value,
  onChange,
  error,
}: {
  value: Person | null;
  onChange: (person: Person | null) => void;
  error?: string;
}) {
  const me = useAuthStore((s) => s.user);
  const listId = useId();
  const [input, setInput] = useState("");
  const [search, setSearch] = useState("");
  useEffect(() => {
    const timer = setTimeout(() => setSearch(input.trim()), 300);
    return () => clearTimeout(timer);
  }, [input]);

  const { data, isFetching, isError } = useQuery({
    queryKey: [...AGREEMENTS_KEY, "people", search],
    queryFn: async (): Promise<Person[]> => {
      const res = await api.get("/users", {
        params: { page: 1, limit: 8, search },
      });
      return res.data?.data ?? [];
    },
    enabled: search.length >= 2 && !value,
  });
  const people = (data ?? []).filter((p) => p.id !== (me?.userId ?? me?.id));

  if (value) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3">
        <div className="min-w-0">
          <p className="text-sm font-bold text-white break-words">
            {value.name}
          </p>
          <p className="text-xs text-white/50 break-all">{value.email}</p>
        </div>
        <button
          type="button"
          onClick={() => onChange(null)}
          className={SECONDARY}
        >
          Change person
        </button>
      </div>
    );
  }
  return (
    <div>
      <TextField
        label="Person"
        required
        type="search"
        autoComplete="off"
        placeholder="Search by name or email"
        value={input}
        error={error}
        aria-controls={listId}
        onChange={(e) => setInput(e.target.value)}
      />
      <div id={listId} aria-live="polite" className="mt-2">
        {search.length < 2 ? null : isFetching ? (
          <p className="text-xs text-white/50">Searching...</p>
        ) : isError ? (
          <p className="text-xs text-red-400">
            Couldn&apos;t search for people. Try again.
          </p>
        ) : people.length === 0 ? (
          <p className="text-xs text-white/50">Nobody found.</p>
        ) : (
          <ul className="rounded-xl border border-white/10 divide-y divide-white/5 overflow-hidden">
            {people.map((p) => (
              <li key={p.id}>
                <button
                  type="button"
                  onClick={() =>
                    onChange({ id: p.id, name: p.name, email: p.email })
                  }
                  className="w-full text-left px-4 py-2.5 hover:bg-white/5 focus-visible:bg-white/10"
                >
                  <span className="block text-sm text-white break-words">
                    {p.name}
                  </span>
                  <span className="block text-xs text-white/50 break-all">
                    {p.email}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
