"use client";

import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import {
  activateFeePolicy,
  discardFeePolicyDraft,
  fetchFeePolicy,
  returnToSeparateFees,
  saveFeePolicyDraft,
  type FeeParts,
  type FeePolicyOverview,
  type FeeScope,
} from "@/shared/api/fee-policy";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { parsePercent } from "@/shared/lib/percent";

export const FEE_POLICY_KEY = ["admin", "fee-policy"];

const input =
  "rounded-xl border border-white/10 bg-white/5 px-3 py-2.5 text-sm text-white outline-none focus:border-accent/40";
const primary =
  "rounded-xl bg-accent px-4 py-2.5 text-sm font-bold text-black transition-all hover:opacity-90 disabled:opacity-30";
const quiet =
  "rounded-xl border border-white/10 px-4 py-2.5 text-sm font-bold text-white/70 hover:text-white disabled:opacity-30";

/** "5% + 3% processing", as the customer is charged. */
function describe(parts: FeeParts | null): string {
  if (!parts || parts.percentage == null) return "Not set";
  return [
    `${parts.percentage}%`,
    parts.processingPercentage > 0
      ? `${parts.processingPercentage}% processing`
      : null,
    parts.fixedAmount ? `₱${parts.fixedAmount}` : null,
  ]
    .filter(Boolean)
    .join(" + ");
}

function DraftForm({
  policy,
  busy,
  onSave,
}: {
  policy: FeePolicyOverview;
  busy: boolean;
  onSave: (draft: Parameters<typeof saveFeePolicyDraft>[0]) => void;
}) {
  const from =
    policy.draft ?? (policy.mode === "unified" ? policy.current : null);
  const [rate, setRate] = useState(
    from?.percentage == null ? "" : String(from.percentage),
  );
  const [own, setOwn] = useState(from?.overridesEnabled ?? false);
  const [rates, setRates] = useState<Record<FeeScope, string>>(() => {
    const text = (scope: FeeScope) => {
      const value = from?.overrides[scope];
      return value == null ? "" : String(value);
    };
    return {
      event: text("event"),
      venue: text("venue"),
      asset: text("asset"),
      service: text("service"),
    };
  });

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    const percentage = parsePercent(rate);
    const overrides: Partial<Record<FeeScope, number | null>> = {};
    let wrong = percentage === null;
    for (const { scope } of policy.comparison) {
      const text = rates[scope].trim();
      const value = text === "" ? null : parsePercent(text);
      if (own && text !== "" && value === null) wrong = true;
      overrides[scope] = value;
    }
    if (wrong || percentage === null) {
      toast.error("Enter percentages from 0 to 100, like 5 or 11.5.");
      return;
    }
    onSave({ percentage, overridesEnabled: own, overrides });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <label
          htmlFor="service-fee"
          className="text-sm font-semibold text-white"
        >
          One fee for every booking
        </label>
        <span className="flex items-center gap-2">
          <input
            id="service-fee"
            type="text"
            inputMode="decimal"
            value={rate}
            onChange={(e) => setRate(e.target.value)}
            className={`${input} w-20 text-right`}
          />
          <span className="text-sm text-white/60">%</span>
        </span>
      </div>
      <label className="flex items-center gap-3 text-sm text-white/70">
        <input
          type="checkbox"
          checked={own}
          onChange={(e) => setOwn(e.target.checked)}
          className="h-5 w-5 accent-accent"
        />
        Use a different rate for some bookings
      </label>
      {own && (
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {policy.comparison.map(({ scope, label }) => (
            <div
              key={scope}
              className="flex items-center justify-between gap-2"
            >
              <label
                htmlFor={`service-fee-${scope}`}
                className="text-sm text-white/70"
              >
                {label}
              </label>
              <span className="flex items-center gap-2">
                <input
                  id={`service-fee-${scope}`}
                  type="text"
                  inputMode="decimal"
                  placeholder={rate || "Same"}
                  value={rates[scope]}
                  onChange={(e) =>
                    setRates((all) => ({ ...all, [scope]: e.target.value }))
                  }
                  className={`${input} w-20 text-right placeholder:text-white/30`}
                />
                <span className="text-sm text-white/60">%</span>
              </span>
            </div>
          ))}
        </div>
      )}
      <button type="submit" disabled={busy} className={quiet}>
        Save draft
      </button>
    </form>
  );
}

/**
 * The one FoxPassport service fee (D23): drafted and compared with today's
 * fees, then activated once it is approved. Activating it replaces the separate
 * fees at once, so there is no other rate to set to zero.
 */
export default function AdminServiceFee({
  onChanged,
}: {
  onChanged: () => void;
}) {
  const queryClient = useQueryClient();
  const [approval, setApproval] = useState("");
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: FEE_POLICY_KEY,
    queryFn: fetchFeePolicy,
  });
  const change = useMutation({
    mutationFn: ({ run }: { run: () => Promise<void>; done: string }) => run(),
    onSuccess: (_nothing, { done }) => {
      toast.success(done);
      setApproval("");
    },
    onError: (error) =>
      toast.error(getApiErrorMessage(error, "Couldn't save. Try again.")),
    // Also after a refusal: someone else may have changed the draft.
    onSettled: async () => {
      await queryClient.invalidateQueries({ queryKey: ["admin"] });
      onChanged();
    },
  });

  const body = () => {
    if (isPending) {
      return (
        <p className="py-6 text-center text-sm text-white/40">Loading...</p>
      );
    }
    if (isError) {
      return (
        <p className="py-6 text-center text-sm text-red-400" role="alert">
          Couldn&apos;t load the service fee.{" "}
          <button
            type="button"
            onClick={() => refetch()}
            className="font-bold underline"
          >
            Try again
          </button>
        </p>
      );
    }
    const { draft, mode, activationAllowed, comparison } = data;
    const reference = approval.trim();
    const approvalBox = (
      <input
        type="text"
        aria-label="Where the approval is recorded"
        placeholder="Where the approval is recorded"
        value={approval}
        onChange={(e) => setApproval(e.target.value)}
        className={`${input} min-w-0 flex-1 basis-56 placeholder:text-white/30`}
      />
    );
    return (
      <div className="space-y-6">
        <DraftForm
          // Starts again from what is stored after every change.
          key={`${draft?.updatedAt}-${data.current?.id}`}
          policy={data}
          busy={change.isPending}
          onSave={(next) =>
            change.mutate({
              run: () => saveFeePolicyDraft(next),
              done: "Draft saved. No price has changed.",
            })
          }
        />

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs text-white/40">
              <tr>
                <th className="py-2 pr-4 font-medium">Bookings</th>
                <th className="py-2 pr-4 font-medium">Now</th>
                {draft && <th className="py-2 font-medium">With the draft</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 text-white">
              {comparison.map((row) => (
                <tr key={row.scope}>
                  <td className="py-2 pr-4">{row.label}</td>
                  <td className="py-2 pr-4">{describe(row.now)}</td>
                  {draft && (
                    <td className="py-2 font-bold">{describe(row.draft)}</td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {draft && (
          <div className="space-y-3 border-t border-white/5 pt-4">
            {activationAllowed ? (
              <div className="flex flex-wrap gap-2">
                {approvalBox}
                <button
                  type="button"
                  disabled={reference.length < 3 || change.isPending}
                  className={primary}
                  onClick={() => {
                    if (
                      confirm(
                        "Start charging the draft's fee on new bookings now? It replaces the fees shown under Now. Bookings already made keep theirs.",
                      )
                    ) {
                      change.mutate({
                        run: () =>
                          activateFeePolicy({
                            id: draft.id,
                            reviewedAt: draft.updatedAt,
                            approvalReference: reference,
                          }),
                        done: "New bookings now pay the service fee.",
                      });
                    }
                  }}
                >
                  Activate
                </button>
              </div>
            ) : (
              <p className="text-sm text-amber-300">
                This can&apos;t be activated until its rate is approved.
              </p>
            )}
            <button
              type="button"
              disabled={change.isPending}
              className={quiet}
              onClick={() =>
                confirm("Discard this draft?") &&
                change.mutate({
                  run: discardFeePolicyDraft,
                  done: "Draft discarded.",
                })
              }
            >
              Discard draft
            </button>
          </div>
        )}

        {mode === "unified" && !draft && (
          <div className="flex flex-wrap gap-2 border-t border-white/5 pt-4">
            {approvalBox}
            <button
              type="button"
              disabled={reference.length < 3 || change.isPending}
              className={quiet}
              onClick={() =>
                confirm(
                  "Go back to the separate fees for new bookings? Bookings already made keep the service fee.",
                ) &&
                change.mutate({
                  run: () => returnToSeparateFees(reference),
                  done: "New bookings pay the separate fees again.",
                })
              }
            >
              Go back to separate fees
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <section aria-labelledby="service-fee-title" className="mb-10">
      <h2
        id="service-fee-title"
        className="text-xl font-display font-bold text-white"
      >
        FoxPassport service fee
      </h2>
      <p className="mt-0.5 text-sm text-white/40">
        {data?.mode === "unified"
          ? "In use: new bookings pay this one fee, with no processing fee."
          : "Not in use yet: bookings pay the separate fees below. Once active, this one fee replaces them."}
      </p>
      <div className="glass-card mt-4 rounded-2xl border border-white/5 p-5">
        {body()}
      </div>
    </section>
  );
}
