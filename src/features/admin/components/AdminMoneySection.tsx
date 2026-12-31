import type { ReactNode } from "react";

/** A titled admin list with its loading, failed and empty states. */
export function AdminMoneySection({
  id,
  title,
  about,
  query,
  empty,
  children,
}: {
  id: string;
  title: string;
  about: string;
  query: { isPending: boolean; isError: boolean; refetch: () => unknown };
  /** Shown instead of the list when there is nothing in it. */
  empty: string | null;
  children: ReactNode;
}) {
  return (
    <section
      aria-labelledby={id}
      className="glass-card rounded-[2rem] border border-white/5 overflow-hidden"
    >
      <div className="px-6 sm:px-8 py-6 border-b border-white/5">
        <h2 id={id} className="text-xl font-display font-bold text-white">
          {title}
        </h2>
        <p className="text-sm text-white/60 mt-1">{about}</p>
      </div>
      {query.isPending ? (
        <p role="status" className="py-12 text-center text-white/60 text-sm">
          Loading...
        </p>
      ) : query.isError ? (
        <div className="py-12 px-6 text-center text-sm space-y-3">
          <p role="alert" className="text-red-300">
            Could not load this list.
          </p>
          <button
            type="button"
            onClick={() => void query.refetch()}
            className="px-4 py-2 rounded-lg bg-white/10 text-white text-xs font-bold hover:bg-white/15"
          >
            Try again
          </button>
        </div>
      ) : empty ? (
        <p className="py-12 text-center text-white/60 text-sm">{empty}</p>
      ) : (
        children
      )}
    </section>
  );
}
