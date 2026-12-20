/** Your places didn't load: says so, and tries again without a page reload. */
export function PlacesLoadError({
  retrying,
  onRetry,
}: {
  retrying: boolean;
  onRetry: () => void;
}) {
  return (
    <div className="space-y-2">
      <p className="text-sm text-red-400" role="alert">
        Your places couldn&apos;t be loaded.
      </p>
      <button
        type="button"
        onClick={onRetry}
        disabled={retrying}
        className="min-h-11 rounded-xl border border-white/15 px-4 text-sm font-bold text-white hover:bg-white/5 disabled:opacity-60"
      >
        {retrying ? "Trying again…" : "Try again"}
      </button>
    </div>
  );
}
