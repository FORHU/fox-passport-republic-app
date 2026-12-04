"use client";

import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@/shared/components/ui/sheet";
import { Money } from "@/shared/components/ui/Money";
import type {
  IncomingMatchRequest,
  MatchPreviewItem,
} from "@/features/gamification/api/passport";
import { useMatchPreview } from "@/features/gamification/hooks/usePassport";

const STATUS_AGREED = "text-accent bg-accent/10 border-accent/30";
const STATUS_ENDED = "text-red-400 bg-red-500/10 border-red-500/30";

// Theme classes, not hex, so the pills follow light mode too.
const ITEM_STATUS: Record<
  MatchPreviewItem["status"],
  { label: string; className: string }
> = {
  accepted: { label: "Agreed", className: STATUS_AGREED },
  secured: { label: "Agreed", className: STATUS_AGREED },
  pending: {
    label: "Waiting",
    className: "text-amber-400 bg-amber-500/10 border-amber-500/30",
  },
  declined: { label: "Declined", className: STATUS_ENDED },
  expired: { label: "Expired", className: STATUS_ENDED },
  open: {
    label: "Not chosen yet",
    className: "text-white/50 bg-white/5 border-white/10",
  },
};

const KIND_ICON: Record<MatchPreviewItem["type"], string> = {
  venue: "location_city",
  asset: "speaker",
  service: "room_service",
};

const titleCase = (s: string) =>
  s.replace(/_/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());

interface MatchPreviewSheetProps {
  /** The request being looked at; null closes the panel. */
  request: IncomingMatchRequest | null;
  onOpenChange: (open: boolean) => void;
  onAccept: (request: IncomingMatchRequest) => void;
  onDecline: (request: IncomingMatchRequest) => void;
  responding: boolean;
}

/**
 * The whole planned package behind a request (api#600): what the event is,
 * where, for how many, and who else is in it, so a Supplier decides with
 * the plan in front of them. The only price shown is their own.
 */
export function MatchPreviewSheet({
  request,
  onOpenChange,
  onAccept,
  onDecline,
  responding,
}: MatchPreviewSheetProps) {
  const { data, isLoading, isError } = useMatchPreview(
    request && { id: request.id, type: request.type },
  );
  const pending = request?.matchRequestStatus === "pending";
  const pkg = data?.package;
  const others = data?.items.filter((i) => !i.isYours) ?? [];
  const location = pkg
    ? [pkg.placeName, pkg.city, pkg.state].filter(Boolean).join(", ")
    : "";

  return (
    <Sheet open={request !== null} onOpenChange={onOpenChange}>
      <SheetContent className="w-full sm:max-w-lg bg-surface border-white/10 p-0 gap-0">
        <div className="flex-1 overflow-y-auto">
          {pkg?.images[0] && (
            <img
              src={pkg.images[0]}
              alt=""
              className="h-44 w-full object-cover"
            />
          )}
          <div className="p-6 space-y-6">
            <div className="pr-10">
              <p className="text-[10px] font-black uppercase tracking-widest text-white/40">
                Package request
              </p>
              <SheetTitle className="font-display font-bold text-2xl text-white mt-1">
                {pkg?.name ?? request?.template.name}
              </SheetTitle>
              <SheetDescription className="text-sm text-white/50 mt-1">
                Planned by {pkg?.host.name ?? request?.template.owner?.name}
              </SheetDescription>
            </div>

            {isLoading ? (
              <p className="text-sm text-white/40">Loading the plan…</p>
            ) : isError || !data || !pkg ? (
              <p className="text-sm text-white/50">
                The plan couldn&apos;t be loaded. Try again in a moment.
              </p>
            ) : (
              <>
                <dl className="grid grid-cols-2 gap-3">
                  {[
                    { label: "Where", value: location || "Not set yet" },
                    {
                      label: "Guests",
                      value: pkg.maxAttendees
                        ? `Up to ${pkg.maxAttendees}`
                        : "Not set yet",
                    },
                    { label: "Type", value: titleCase(pkg.category) },
                    {
                      label: "Cancellation",
                      value: pkg.cancellationPolicy?.name ?? "No policy",
                    },
                  ].map((f) => (
                    <div
                      key={f.label}
                      className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3"
                    >
                      <dt className="text-[9px] font-black uppercase tracking-widest text-white/40">
                        {f.label}
                      </dt>
                      <dd className="text-sm text-white mt-1">{f.value}</dd>
                    </div>
                  ))}
                </dl>

                {pkg.description && (
                  <section>
                    <h4 className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-2">
                      About the event
                    </h4>
                    <p className="text-sm text-white/70 whitespace-pre-line">
                      {pkg.description}
                    </p>
                  </section>
                )}

                <section>
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-2">
                    Your part
                  </h4>
                  <div className="rounded-2xl border border-accent/30 bg-accent/5 px-4 py-3 flex items-center justify-between gap-3">
                    <span className="text-sm font-bold text-white truncate">
                      {request?.item?.name ?? titleCase(data.request.type)}
                    </span>
                    <span className="text-sm font-bold text-accent shrink-0">
                      <Money
                        amount={data.request.agreedPrice}
                        from={data.request.currency}
                      />
                    </span>
                  </div>
                </section>

                <section>
                  <h4 className="text-[10px] font-black uppercase tracking-widest text-white/40 mb-2">
                    Also in this package
                  </h4>
                  {others.length === 0 ? (
                    <p className="text-sm text-white/40">
                      Nothing else yet: yours is the first item.
                    </p>
                  ) : (
                    <ul className="space-y-2">
                      {others.map((i) => {
                        const st = ITEM_STATUS[i.status] ?? ITEM_STATUS.open;
                        return (
                          <li
                            key={`${i.type}-${i.id}`}
                            className="rounded-2xl bg-white/5 border border-white/10 px-4 py-3 flex items-center gap-3"
                          >
                            <span className="material-symbols-outlined text-lg text-white/40 shrink-0">
                              {KIND_ICON[i.type]}
                            </span>
                            <div className="flex-1 min-w-0">
                              <p className="text-sm text-white truncate">
                                {i.quantity && i.quantity > 1
                                  ? `${i.quantity} × `
                                  : ""}
                                {i.name}
                              </p>
                              <p className="text-[10px] text-white/40">
                                {titleCase(
                                  i.type === "asset" ? "gear" : i.type,
                                )}
                                {i.isOptional ? " · Optional" : ""}
                              </p>
                            </div>
                            <span
                              className={`w-24 text-center text-[9px] font-black uppercase tracking-widest px-2 py-1 rounded-full border shrink-0 ${st.className}`}
                            >
                              {st.label}
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </section>
              </>
            )}
          </div>
        </div>

        {request && pending && (
          <div className="border-t border-white/10 p-4 flex gap-3">
            <button
              onClick={() => onDecline(request)}
              disabled={responding}
              className="flex-1 py-3 rounded-2xl bg-white/5 border border-white/10 text-white/60 text-sm font-bold hover:text-white hover:bg-white/10 transition-all disabled:opacity-50 cursor-pointer"
            >
              Decline
            </button>
            <button
              onClick={() => onAccept(request)}
              disabled={responding}
              className="flex-1 py-3 rounded-2xl bg-accent text-black text-sm font-bold hover:opacity-90 transition-all disabled:opacity-50 cursor-pointer"
            >
              Accept
            </button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
