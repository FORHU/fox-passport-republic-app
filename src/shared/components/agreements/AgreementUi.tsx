import type { ReactNode } from "react";
import type { AgreementStatus } from "@/shared/api/agreements";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { STATUS } from "@/shared/components/agreements/agreementLabels";

/** Small pieces the agreement screens share. */

export const FIELD =
  "w-full bg-white/5 border border-white/10 rounded-xl px-3 py-2.5 text-sm text-white placeholder-white/30 focus:border-accent/50 focus:outline-none focus:ring-1 focus:ring-accent disabled:opacity-50";
export const LABEL = "block text-xs font-bold text-white/80 mb-1.5";
export const PRIMARY =
  "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-accent text-black text-sm font-bold hover:opacity-90 disabled:opacity-50";
export const SECONDARY =
  "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-white/10 bg-white/5 text-white/80 text-sm font-bold hover:bg-white/10 hover:text-white disabled:opacity-50";
export const DANGER =
  "inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-red-500/30 text-red-400 text-sm font-bold hover:bg-red-500/10 disabled:opacity-50";

export function Badge({
  children,
  style,
}: {
  children: ReactNode;
  style: string;
}) {
  return (
    <span
      className={`px-2 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${style}`}
    >
      {children}
    </span>
  );
}

export function StatusBadge({ status }: { status: AgreementStatus }) {
  const { label, style } = STATUS[status];
  return <Badge style={style}>{label}</Badge>;
}

export function Card({
  title,
  children,
}: {
  title: string;
  children: ReactNode;
}) {
  return (
    <section className="glass-card rounded-2xl border border-white/5 p-5 sm:p-6">
      <h2 className="text-base font-display font-bold text-white mb-4">
        {title}
      </h2>
      {children}
    </section>
  );
}

export function LoadingNote({ children }: { children: ReactNode }) {
  return (
    <p role="status" className="py-16 text-center text-white/50 text-sm">
      {children}
    </p>
  );
}

export function EmptyNote({ children }: { children: ReactNode }) {
  return (
    <p className="py-16 px-6 text-center text-white/50 text-sm">{children}</p>
  );
}

/** Why something didn't load. Trying again can't fix a missing permission. */
export function LoadError({
  error,
  what,
  onRetry,
}: {
  error: unknown;
  what: string;
  onRetry: () => void;
}) {
  const status = (error as { response?: { status?: number } } | null)?.response
    ?.status;
  const refused = status === 403;
  return (
    <div
      role="alert"
      className="py-16 px-6 text-center text-red-400 text-sm space-y-3"
    >
      <p>
        {refused
          ? `You don't have permission to see ${what}.`
          : getApiErrorMessage(error, `Couldn't load ${what}.`)}
      </p>
      {!refused && status !== 404 && (
        <button type="button" onClick={onRetry} className={SECONDARY}>
          Try again
        </button>
      )}
    </div>
  );
}
