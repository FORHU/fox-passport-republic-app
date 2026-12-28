"use client";

import PageLoader from "@/shared/components/ui/PageLoader";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { canAccessAdmin } from "@/shared/lib/permissions";
import { rejectionReasonError } from "@/shared/lib/rejectionReason";
import { StyledSelect } from "@/shared/components/ui/StyledSelect";
import {
  fetchDisputedBookings,
  resolveDispute,
  issueItemizedRefund,
  issueBookingRefund,
  fetchUnassignedDashboardRefunds,
  assignDashboardRefund,
  type UnassignedDashboardRefund,
  type DisputeRecord,
} from "@/features/booking/api/bookings";
import { currencySymbol } from "@/shared/lib/currency";

const DISPUTE_STATUS_STYLES: Record<string, string> = {
  pending: "bg-yellow-500/10 text-yellow-400",
  approved: "bg-accent/10 text-accent",
  rejected: "bg-white/10 text-white/50",
  refunded: "bg-green-500/10 text-green-400",
  refund_failed: "bg-red-500/10 text-red-400",
};

function newRefundIdempotencyKey() {
  return typeof crypto !== "undefined" && "randomUUID" in crypto
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random()}`;
}

function DisputeBadge({ status }: { status: string }) {
  return (
    <span
      className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${DISPUTE_STATUS_STYLES[status] ?? "bg-white/10 text-white/60"}`}
    >
      {status.replace(/_/g, " ")}
    </span>
  );
}

/**
 * Admin surface for both refund paths this app has. Money only goes back
 * through Stripe; nothing here records a refund paid another way (api#939).
 *  - Disputes below are refunds that didn't go through (approve = send it
 *    again through Stripe, reject = close it without sending money).
 *  - The itemized form refunds ONE asset/service transaction, validated
 *    against what's actually left refundable on it.
 *
 * There is no "browse all paid transactions" admin list yet — an admin
 * enters the transaction id directly (found via the dispute/booking record,
 * or the provider/citizen support conversation). Building a full
 * transaction browser is a separate, larger feature.
 */
export default function AdminRefundsClient() {
  const router = useRouter();
  const { user, isLoading: authLoading } = useAuthStore();

  const [disputes, setDisputes] = useState<DisputeRecord[]>([]);
  const [loadingDisputes, setLoadingDisputes] = useState(true);
  const [disputesError, setDisputesError] = useState(false);
  const [busyDisputeId, setBusyDisputeId] = useState<string | null>(null);
  const [unassignedRefunds, setUnassignedRefunds] = useState<
    UnassignedDashboardRefund[]
  >([]);
  const [loadingUnassignedRefunds, setLoadingUnassignedRefunds] =
    useState(true);
  const [unassignedRefundsError, setUnassignedRefundsError] = useState(false);
  const [refundTargets, setRefundTargets] = useState<
    Record<string, { target: "booking" | "line" | "platform"; lineId: string }>
  >({});
  const [confirmingAssignmentId, setConfirmingAssignmentId] = useState<
    string | null
  >(null);
  const [assigningRefundId, setAssigningRefundId] = useState<string | null>(
    null,
  );

  const [form, setForm] = useState({
    transactionId: "",
    kind: "asset" as "asset" | "service",
    amount: "",
    reason: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [itemizedRefundKey, setItemizedRefundKey] = useState<string | null>(
    null,
  );
  const [reviewingBookingRefund, setReviewingBookingRefund] = useState(false);
  const [bookingRefundKey, setBookingRefundKey] = useState<string | null>(null);
  const [bookingRefundForm, setBookingRefundForm] = useState({
    bookingId: "",
    amount: "",
    reason: "",
    target: "booking" as "booking" | "line" | "platform",
    lineId: "",
  });
  const [bookingRefundResult, setBookingRefundResult] = useState<{
    sent: number;
    failed: number;
  } | null>(null);
  const [lastResult, setLastResult] = useState<{
    id: string;
    status: string;
    alreadyPaidOutWarning?: boolean;
  } | null>(null);

  useEffect(() => {
    if (authLoading) return;
    if (!user || !canAccessAdmin(user)) {
      router.replace("/");
    }
  }, [authLoading, user, router]);

  const loadDisputes = useCallback(async () => {
    setDisputesError(false);
    try {
      const result = await fetchDisputedBookings();
      setDisputes(result);
    } catch {
      setDisputesError(true);
    } finally {
      setLoadingDisputes(false);
    }
  }, []);

  useEffect(() => {
    loadDisputes();
  }, [loadDisputes]);

  const loadUnassignedRefunds = useCallback(async () => {
    setUnassignedRefundsError(false);
    try {
      setUnassignedRefunds(await fetchUnassignedDashboardRefunds());
    } catch {
      setUnassignedRefundsError(true);
    } finally {
      setLoadingUnassignedRefunds(false);
    }
  }, []);

  useEffect(() => {
    loadUnassignedRefunds();
  }, [loadUnassignedRefunds]);

  // The dispute whose Reject is open, and the reason typed for it (app#630).
  const [rejecting, setRejecting] = useState<{
    id: string;
    reason: string;
  } | null>(null);

  const handleResolve = async (
    disputeId: string,
    action: "approve" | "reject",
    reason?: string,
  ) => {
    setBusyDisputeId(disputeId);
    try {
      await resolveDispute(disputeId, action, reason);
      toast.success(
        action === "approve" ? "Refund sent again" : "Refund closed",
      );
      if (action === "reject") setRejecting(null);
      await loadDisputes();
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Something went wrong";
      toast.error(message);
    } finally {
      setBusyDisputeId(null);
    }
  };

  const handleItemizedRefund = async () => {
    const amount = Number(form.amount);
    if (!form.transactionId.trim()) {
      toast.error("Enter a transaction id");
      return;
    }
    if (!amount || amount <= 0) {
      toast.error("Enter a refund amount greater than zero");
      return;
    }
    if (!form.reason.trim()) {
      toast.error("Enter a reason — it's recorded on the refund permanently");
      return;
    }

    setSubmitting(true);
    const idempotencyKey = itemizedRefundKey ?? newRefundIdempotencyKey();
    setItemizedRefundKey(idempotencyKey);
    setLastResult(null);
    try {
      const refund = await issueItemizedRefund(
        form.transactionId.trim(),
        {
          kind: form.kind,
          amount,
          reason: form.reason.trim(),
        },
        idempotencyKey,
      );
      setLastResult({
        id: refund.id,
        status: refund.status,
        alreadyPaidOutWarning: refund.alreadyPaidOutWarning,
      });
      toast.success(`Refund ${refund.status}`);
      setForm({ transactionId: "", kind: "asset", amount: "", reason: "" });
      setItemizedRefundKey(null);
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Could not issue this refund";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleBookingRefund = async () => {
    const amount = Number(bookingRefundForm.amount);
    const bookingId = bookingRefundForm.bookingId.trim();
    const reason = bookingRefundForm.reason.trim();
    const lineId = bookingRefundForm.lineId.trim();
    if (!bookingId || !amount || amount <= 0 || !reason) return;
    if (bookingRefundForm.target === "line" && !lineId) return;

    setSubmitting(true);
    const idempotencyKey = bookingRefundKey ?? newRefundIdempotencyKey();
    setBookingRefundKey(idempotencyKey);
    setBookingRefundResult(null);
    try {
      const result = await issueBookingRefund(
        bookingId,
        {
          amount,
          reason,
          for: bookingRefundForm.target,
          ...(bookingRefundForm.target === "line" ? { lineId } : {}),
        },
        idempotencyKey,
      );
      setBookingRefundResult({ sent: result.sent, failed: result.failed });
      toast.success("Booking refund submitted to Stripe");
      setBookingRefundForm({
        bookingId: "",
        amount: "",
        reason: "",
        target: "booking",
        lineId: "",
      });
      setBookingRefundKey(null);
      setReviewingBookingRefund(false);
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Could not issue this booking refund";
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  const handleAssignDashboardRefund = async (refundId: string) => {
    const selection = refundTargets[refundId];
    if (!selection || (selection.target === "line" && !selection.lineId)) {
      return;
    }
    setAssigningRefundId(refundId);
    try {
      await assignDashboardRefund(
        refundId,
        selection.target === "line"
          ? { for: "line", lineId: selection.lineId }
          : { for: selection.target },
      );
      toast.success("Dashboard refund assigned");
      setConfirmingAssignmentId(null);
      await loadUnassignedRefunds();
    } catch (error: unknown) {
      const message =
        (error as { response?: { data?: { message?: string } } })?.response
          ?.data?.message ?? "Could not assign this dashboard refund";
      toast.error(message);
    } finally {
      setAssigningRefundId(null);
    }
  };

  if (authLoading || !user || !canAccessAdmin(user)) {
    return <PageLoader />;
  }

  return (
    <div className="min-h-screen bg-black text-white p-6 md:p-10">
      <div className="max-w-3xl mx-auto space-y-10">
        <div>
          <Link
            href="/admin"
            className="text-xs text-white/40 hover:text-white/70 transition-colors mb-3 inline-block"
          >
            ← Admin
          </Link>
          <h1 className="text-2xl font-display font-bold mb-2">Refunds</h1>
          <p className="text-sm text-white/50">
            Itemized single-item refunds, and refunds that didn&apos;t go
            through. Both are sent by Stripe.
          </p>
        </div>

        {/* Itemized refund — Phase B */}
        <section className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-bold mb-1">Itemized refund</h2>
          <p className="text-xs text-white/40 mb-5">
            Refunds a single asset or service transaction. Calls Stripe and is
            validated against what&apos;s actually left refundable on that item
            — cannot exceed it.
          </p>

          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label
                htmlFor="itemized-refund-transaction"
                className="text-xs text-white/50 block mb-1"
              >
                Transaction ID
              </label>
              <input
                id="itemized-refund-transaction"
                value={form.transactionId}
                onChange={(e) => {
                  setItemizedRefundKey(null);
                  setForm((f) => ({ ...f, transactionId: e.target.value }));
                }}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
                placeholder="event-asset or event-service transaction id"
              />
            </div>
            <div>
              <label
                htmlFor="itemized-refund-kind"
                className="text-xs text-white/50 block mb-1"
              >
                Kind
              </label>
              <StyledSelect
                id="itemized-refund-kind"
                value={form.kind}
                onChange={(v) => {
                  setItemizedRefundKey(null);
                  setForm((f) => ({ ...f, kind: v as "asset" | "service" }));
                }}
                options={[
                  { value: "asset", label: "Asset (gear)" },
                  { value: "service", label: "Service (talent)" },
                ]}
                className="py-2"
              />
            </div>
            <div>
              <label
                htmlFor="itemized-refund-amount"
                className="text-xs text-white/50 block mb-1"
              >
                Amount ({currencySymbol()})
              </label>
              <input
                id="itemized-refund-amount"
                type="number"
                min={0}
                value={form.amount}
                onChange={(e) => {
                  setItemizedRefundKey(null);
                  setForm((f) => ({ ...f, amount: e.target.value }));
                }}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
                placeholder="0.00"
              />
            </div>
            <div>
              <label
                htmlFor="itemized-refund-reason"
                className="text-xs text-white/50 block mb-1"
              >
                Reason
              </label>
              <input
                id="itemized-refund-reason"
                value={form.reason}
                onChange={(e) => {
                  setItemizedRefundKey(null);
                  setForm((f) => ({ ...f, reason: e.target.value }));
                }}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
                placeholder="Recorded permanently on the refund"
              />
            </div>
          </div>

          <button
            onClick={handleItemizedRefund}
            disabled={submitting}
            className="h-9 px-5 rounded-full bg-accent text-black text-sm font-bold hover:bg-accent-hover transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
          >
            {submitting ? (
              <>
                <span className="h-3.5 w-3.5 rounded-full border-2 border-black/20 border-t-black animate-spin" />
                Issuing…
              </>
            ) : (
              "Issue refund"
            )}
          </button>

          {lastResult && (
            <div className="mt-4 bg-black/30 border border-white/10 rounded-lg p-3 text-xs">
              <p className="text-white/70">
                Refund <span className="font-mono">{lastResult.id}</span> —{" "}
                <span className="font-bold">{lastResult.status}</span>
              </p>
              {lastResult.alreadyPaidOutWarning && (
                <p className="text-yellow-400 mt-2 flex items-start gap-1.5">
                  <span className="material-symbols-outlined text-[14px] mt-0.5">
                    warning
                  </span>
                  This provider was already paid out for this item. Their share
                  is taken back from that payout once the refund goes through.
                </p>
              )}
            </div>
          )}
        </section>

        <section>
          <h2 className="text-lg font-bold mb-1">
            Dashboard refunds to assign
          </h2>
          <p className="text-xs text-white/40 mb-5">
            These refunds already went through in Stripe. Assigning one records
            who bears the payout deduction; it does not send another refund.
          </p>
          {loadingUnassignedRefunds ? (
            <div className="h-16 rounded-xl bg-white/5 animate-pulse" />
          ) : unassignedRefundsError ? (
            <div className="text-sm text-red-400 flex items-center gap-3">
              Failed to load dashboard refunds.
              <button
                onClick={loadUnassignedRefunds}
                className="underline hover:text-white"
              >
                Retry
              </button>
            </div>
          ) : unassignedRefunds.length === 0 ? (
            <p className="text-sm text-white/40">
              No dashboard refunds need assignment.
            </p>
          ) : (
            <div className="space-y-3">
              {unassignedRefunds.map((refund) => {
                const selection = refundTargets[refund.refundId] ?? {
                  target: "booking" as const,
                  lineId: "",
                };
                const confirming = confirmingAssignmentId === refund.refundId;
                const busy = assigningRefundId === refund.refundId;
                return (
                  <div
                    key={refund.refundId}
                    className="bg-white/5 rounded-xl p-4 border border-white/10 space-y-3"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="text-sm font-bold">
                          {refund.currency} {refund.amount.toFixed(2)}
                        </p>
                        <p className="text-xs text-white/40">
                          Stripe refund{" "}
                          {refund.stripeRefundId ?? refund.refundId} ·{" "}
                          {new Date(refund.refundedAt).toLocaleString()}
                        </p>
                        <p className="text-xs text-white/40">
                          Booking IDs:{" "}
                          {refund.bookingIds.join(", ") || "Sponsorship"}
                        </p>
                      </div>
                      <span className="text-[10px] uppercase tracking-wider text-yellow-300">
                        Already refunded in Stripe
                      </span>
                    </div>
                    <div className="grid sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor={`refund-target-${refund.refundId}`}
                          className="text-xs text-white/50 block mb-1"
                        >
                          Who bears the payout deduction?
                        </label>
                        <StyledSelect
                          id={`refund-target-${refund.refundId}`}
                          value={selection.target}
                          onChange={(value) => {
                            setConfirmingAssignmentId(null);
                            setRefundTargets((current) => ({
                              ...current,
                              [refund.refundId]: {
                                ...selection,
                                target: value as
                                  "booking" | "line" | "platform",
                                lineId:
                                  value === "line" ? selection.lineId : "",
                              },
                            }));
                          }}
                          options={[
                            { value: "booking", label: "Booking participants" },
                            { value: "line", label: "One booking item" },
                            { value: "platform", label: "FoxPassport" },
                          ]}
                          className="py-2"
                        />
                      </div>
                      {selection.target === "line" && (
                        <div>
                          <label
                            htmlFor={`refund-line-${refund.refundId}`}
                            className="text-xs text-white/50 block mb-1"
                          >
                            Booking item
                          </label>
                          <StyledSelect
                            id={`refund-line-${refund.refundId}`}
                            value={selection.lineId}
                            onChange={(lineId) => {
                              setConfirmingAssignmentId(null);
                              setRefundTargets((current) => ({
                                ...current,
                                [refund.refundId]: { ...selection, lineId },
                              }));
                            }}
                            placeholder="Choose an item"
                            options={refund.items.map((item) => ({
                              value: item.id,
                              label: `${item.name ?? item.id} · ${refund.currency} ${item.paid.toFixed(2)}`,
                            }))}
                            className="py-2"
                          />
                        </div>
                      )}
                    </div>
                    {confirming ? (
                      <div
                        className="rounded-lg border border-yellow-500/30 bg-yellow-500/5 p-3 space-y-2"
                        role="alert"
                      >
                        <p className="text-xs">
                          Confirm attribution of this existing Stripe refund to{" "}
                          {selection.target === "line"
                            ? (refund.items.find(
                                (item) => item.id === selection.lineId,
                              )?.name ?? "the selected booking item")
                            : selection.target === "platform"
                              ? "FoxPassport"
                              : "the booking participants"}
                          ?
                        </p>
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => setConfirmingAssignmentId(null)}
                            className="h-8 px-3 rounded-full bg-white/10 text-white/70 text-xs font-bold"
                          >
                            Back
                          </button>
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              handleAssignDashboardRefund(refund.refundId)
                            }
                            className="h-8 px-3 rounded-full bg-accent text-black text-xs font-bold disabled:opacity-50"
                          >
                            {busy ? "Saving…" : "Confirm assignment"}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <button
                        type="button"
                        disabled={
                          selection.target === "line" &&
                          (!selection.lineId || refund.items.length === 0)
                        }
                        onClick={() =>
                          setConfirmingAssignmentId(refund.refundId)
                        }
                        className="h-8 px-3 rounded-full bg-accent text-black text-xs font-bold disabled:opacity-50"
                      >
                        Review assignment
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Whole booking refund, event/venue flow (api#939). */}
        <section className="bg-white/5 border border-white/10 rounded-2xl p-6">
          <h2 className="text-lg font-bold mb-1">
            Event or venue booking refund
          </h2>
          <p className="text-xs text-white/40 mb-5">
            Sends the amount through Stripe. The API checks the booking&apos;s
            remaining refundable payments and records the reason for audit.
          </p>
          <div className="grid sm:grid-cols-2 gap-4 mb-4">
            <div>
              <label
                htmlFor="booking-refund-id"
                className="text-xs text-white/50 block mb-1"
              >
                Booking ID
              </label>
              <input
                id="booking-refund-id"
                value={bookingRefundForm.bookingId}
                onChange={(e) => {
                  setReviewingBookingRefund(false);
                  setBookingRefundKey(null);
                  setBookingRefundResult(null);
                  setBookingRefundForm((f) => ({
                    ...f,
                    bookingId: e.target.value,
                  }));
                }}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label
                htmlFor="booking-refund-amount"
                className="text-xs text-white/50 block mb-1"
              >
                Amount (₱)
              </label>
              <input
                id="booking-refund-amount"
                type="number"
                min="0.01"
                step="0.01"
                value={bookingRefundForm.amount}
                onChange={(e) => {
                  setReviewingBookingRefund(false);
                  setBookingRefundKey(null);
                  setBookingRefundResult(null);
                  setBookingRefundForm((f) => ({
                    ...f,
                    amount: e.target.value,
                  }));
                }}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
              />
            </div>
            <div>
              <label
                htmlFor="booking-refund-target"
                className="text-xs text-white/50 block mb-1"
              >
                Who bears this refund?
              </label>
              <StyledSelect
                id="booking-refund-target"
                value={bookingRefundForm.target}
                onChange={(v) => {
                  setReviewingBookingRefund(false);
                  setBookingRefundKey(null);
                  setBookingRefundResult(null);
                  setBookingRefundForm((f) => ({
                    ...f,
                    target: v as "booking" | "line" | "platform",
                  }));
                }}
                options={[
                  { value: "booking", label: "Booking participants" },
                  { value: "line", label: "One booking item" },
                  { value: "platform", label: "FoxPassport" },
                ]}
                className="py-2"
              />
            </div>
            {bookingRefundForm.target === "line" && (
              <div>
                <label
                  htmlFor="booking-refund-line"
                  className="text-xs text-white/50 block mb-1"
                >
                  Booking item transaction ID
                </label>
                <input
                  id="booking-refund-line"
                  value={bookingRefundForm.lineId}
                  onChange={(e) => {
                    setReviewingBookingRefund(false);
                    setBookingRefundKey(null);
                    setBookingRefundResult(null);
                    setBookingRefundForm((f) => ({
                      ...f,
                      lineId: e.target.value,
                    }));
                  }}
                  className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
                />
              </div>
            )}
            <div className="sm:col-span-2">
              <label
                htmlFor="booking-refund-reason"
                className="text-xs text-white/50 block mb-1"
              >
                Reason
              </label>
              <textarea
                id="booking-refund-reason"
                maxLength={500}
                value={bookingRefundForm.reason}
                onChange={(e) => {
                  setReviewingBookingRefund(false);
                  setBookingRefundKey(null);
                  setBookingRefundResult(null);
                  setBookingRefundForm((f) => ({
                    ...f,
                    reason: e.target.value,
                  }));
                }}
                rows={3}
                className="w-full bg-black/40 border border-white/10 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-accent"
              />
            </div>
          </div>
          {reviewingBookingRefund ? (
            <div
              className="rounded-xl border border-yellow-500/30 bg-yellow-500/5 p-4 space-y-3"
              role="alert"
            >
              <p className="text-sm">
                Confirm sending ₱{Number(bookingRefundForm.amount).toFixed(2)}{" "}
                through Stripe for booking{" "}
                <span className="font-mono">
                  {bookingRefundForm.bookingId.trim()}
                </span>
                ?
              </p>
              <p className="text-xs text-white/50">
                This action creates a financial transaction and cannot be undone
                here.
              </p>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setReviewingBookingRefund(false)}
                  className="h-9 px-4 rounded-full bg-white/10 text-white/70 text-sm"
                >
                  Back
                </button>
                <button
                  type="button"
                  onClick={handleBookingRefund}
                  disabled={submitting}
                  className="h-9 px-4 rounded-full bg-accent text-black text-sm font-bold disabled:opacity-50"
                >
                  {submitting ? "Sending…" : "Confirm and send refund"}
                </button>
              </div>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => {
                const amount = Number(bookingRefundForm.amount);
                if (
                  !bookingRefundForm.bookingId.trim() ||
                  !amount ||
                  amount <= 0 ||
                  !bookingRefundForm.reason.trim() ||
                  (bookingRefundForm.target === "line" &&
                    !bookingRefundForm.lineId.trim())
                ) {
                  toast.error(
                    "Complete the booking, amount, target and reason fields",
                  );
                  return;
                }
                setReviewingBookingRefund(true);
              }}
              className="h-9 px-5 rounded-full bg-accent text-black text-sm font-bold hover:bg-accent-hover transition-colors"
            >
              Review booking refund
            </button>
          )}
          {bookingRefundResult && (
            <p className="mt-3 text-xs text-white/70" role="status">
              Stripe accepted ₱{bookingRefundResult.sent.toFixed(2)}; failed
              amount ₱{bookingRefundResult.failed.toFixed(2)}.
            </p>
          )}
        </section>

        {/* Existing whole-booking disputes */}
        <section>
          <h2 className="text-lg font-bold mb-1">Booking disputes</h2>
          <p className="text-xs text-white/40 mb-5">
            Refunds that didn&apos;t go through. Approve sends the refund again
            through Stripe; reject closes it without sending money.
          </p>

          {loadingDisputes ? (
            <div className="space-y-3">
              {[1, 2].map((i) => (
                <div
                  key={i}
                  className="h-16 rounded-xl bg-white/5 animate-pulse"
                />
              ))}
            </div>
          ) : disputesError ? (
            <div className="text-sm text-red-400 flex items-center gap-3">
              Failed to load disputes.
              <button
                onClick={loadDisputes}
                className="underline hover:text-white"
              >
                Retry
              </button>
            </div>
          ) : disputes.length === 0 ? (
            <p className="text-sm text-white/40">No open disputes.</p>
          ) : (
            <div className="space-y-3">
              {disputes.map((d) => {
                const isBusy = busyDisputeId === d.id;
                const isRejecting = rejecting?.id === d.id;
                const reasonError = isRejecting
                  ? rejectionReasonError(rejecting.reason)
                  : null;
                return (
                  <div
                    key={d.id}
                    className="bg-white/5 rounded-xl p-4 border border-white/10"
                  >
                    <div className="flex items-center justify-between gap-4">
                      <div className="min-w-0">
                        <p className="text-sm font-bold truncate">
                          {d.booking?.event?.name ??
                            d.booking?.service?.name ??
                            d.booking?.asset?.name ??
                            "Booking"}
                        </p>
                        <p className="text-xs text-white/40 truncate">
                          {d.citizen?.name} · {d.reason}
                        </p>
                      </div>
                      <div className="flex items-center gap-3 shrink-0">
                        <DisputeBadge status={d.status} />
                        {d.status === "refund_failed" && (
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => handleResolve(d.id, "approve")}
                              disabled={isBusy}
                              className="h-8 px-3 rounded-full bg-accent text-black text-xs font-bold hover:bg-accent-hover transition-colors disabled:opacity-50"
                            >
                              {isBusy ? "…" : "Approve"}
                            </button>
                            <button
                              onClick={() =>
                                setRejecting(
                                  isRejecting ? null : { id: d.id, reason: "" },
                                )
                              }
                              disabled={isBusy}
                              aria-expanded={isRejecting}
                              className="h-8 px-3 rounded-full bg-white/10 text-white/70 text-xs font-bold hover:bg-red-500/20 hover:text-red-400 transition-colors disabled:opacity-50"
                            >
                              Reject
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                    {isRejecting && (
                      <div className="mt-3 space-y-2">
                        <label
                          htmlFor={`dispute-reason-${d.id}`}
                          className="block text-xs font-bold text-white/60"
                        >
                          Why is it rejected? The citizen reads this.
                        </label>
                        <textarea
                          id={`dispute-reason-${d.id}`}
                          value={rejecting.reason}
                          onChange={(e) =>
                            setRejecting({ id: d.id, reason: e.target.value })
                          }
                          rows={3}
                          maxLength={1000}
                          className="w-full rounded-xl bg-black/30 border border-white/10 p-3 text-sm text-white"
                        />
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-xs text-white/40">
                            {reasonError ?? "Ready to send"}
                          </p>
                          <div className="flex items-center gap-2">
                            <button
                              onClick={() => setRejecting(null)}
                              className="h-8 px-3 rounded-full bg-white/10 text-white/70 text-xs font-bold"
                            >
                              Cancel
                            </button>
                            <button
                              onClick={() =>
                                handleResolve(d.id, "reject", rejecting.reason)
                              }
                              disabled={isBusy || !!reasonError}
                              className="h-8 px-3 rounded-full bg-red-500/80 text-white text-xs font-bold disabled:opacity-50"
                            >
                              {isBusy ? "…" : "Confirm reject"}
                            </button>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
