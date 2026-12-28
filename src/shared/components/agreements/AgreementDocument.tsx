import type { TemplateContent, Terms, TermDefinition } from "@/shared/api/agreements";

const TERM_TYPE_LABEL = { percentage: "Percentage", money: "Amount", integer: "Whole number", date: "Date", text: "Text" } as const;
function termValue(term: TermDefinition, value: string | number | undefined) {
  if (value === undefined || value === "") return "Not set";
  return term.type === "percentage" ? `${value}%` : String(value);
}

export function ClauseText({ content }: { content: TemplateContent }) {
  return <div className="space-y-5"><h3 className="break-words text-lg font-bold text-white">{content.title}</h3><ol className="space-y-5">{content.clauses.map((c, i) => <li key={c.key}><h4 className="break-words text-sm font-bold text-white">{i + 1}. {c.heading}</h4><p className="mt-1 whitespace-pre-wrap break-words text-sm leading-relaxed text-white/70">{c.body}</p></li>)}</ol></div>;
}

export function TermsList({ content, terms }: { content: TemplateContent; terms?: Terms }) {
  if (content.termsDefinition.length === 0) return <p className="text-sm text-white/50">No commercial terms.</p>;
  return <dl className="divide-y divide-white/5">{content.termsDefinition.map((t) => <div key={t.key} className="grid gap-1 py-2.5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.5fr)] sm:gap-4"><dt className="break-words text-sm text-white/50">{t.label}</dt><dd className="whitespace-pre-wrap break-words text-sm text-white">{terms ? termValue(t, terms[t.key]) : `${TERM_TYPE_LABEL[t.type]}, ${t.required ? "required" : "optional"}`}</dd></div>)}</dl>;
}

export function AgreementDocument({ content, terms }: { content: TemplateContent; terms: Terms }) {
  return <div className="space-y-6"><ClauseText content={content} /><section><h2 className="mb-2 font-bold">Terms</h2><TermsList content={content} terms={terms} /></section></div>;
}
