import type { TemplateContent, Terms } from "@/shared/api/agreements";
import { TERM_TYPE_LABEL, termValue } from "./agreementLabels";

/** The clauses. Always plain text: React escapes it, and nothing here is HTML. */
export function ClauseText({ content }: { content: TemplateContent }) {
  return (
    <div className="space-y-5">
      <h3 className="text-lg font-bold text-white break-words">
        {content.title}
      </h3>
      <ol className="space-y-5">
        {content.clauses.map((c, i) => (
          <li key={c.key}>
            <h4 className="text-sm font-bold text-white break-words">
              {i + 1}. {c.heading}
            </h4>
            <p className="mt-1 text-sm leading-relaxed text-white/70 whitespace-pre-wrap break-words">
              {c.body}
            </p>
          </li>
        ))}
      </ol>
    </div>
  );
}

/** The commercial terms with one person's values, or only what a template asks. */
export function TermsList({
  content,
  terms,
}: {
  content: TemplateContent;
  terms?: Terms;
}) {
  if (content.termsDefinition.length === 0) {
    return <p className="text-sm text-white/50">No commercial terms.</p>;
  }
  return (
    <dl className="divide-y divide-white/5">
      {content.termsDefinition.map((t) => (
        <div
          key={t.key}
          className="py-2.5 grid gap-1 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:gap-4"
        >
          <dt className="text-sm text-white/50 break-words">{t.label}</dt>
          <dd className="text-sm text-white whitespace-pre-wrap break-words">
            {terms
              ? termValue(t, terms[t.key])
              : `${TERM_TYPE_LABEL[t.type]}, ${t.required ? "required" : "optional"}`}
          </dd>
        </div>
      ))}
    </dl>
  );
}
