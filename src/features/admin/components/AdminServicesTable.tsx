"use client";

import { DialogPanel } from "@/shared/components/ui/DialogPanel";
import React, { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import api from "@/shared/lib/axios";
import { toast } from "sonner";
import {
  REJECTION_REASON_MAX,
  REJECTION_REASON_MIN as MIN_REJECTION_REASON_LENGTH,
} from "@/shared/lib/rejectionReason";
import { getApiErrorMessage } from "@/shared/lib/apiError";
import { useQueryClient } from "@tanstack/react-query";
import { Money } from "@/shared/components/ui/Money";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { hasPermission } from "@/shared/lib/permissions";
import { rateUnit } from "@/shared/lib/rateUnit";

interface ServicesTableProps {
  services: any[];
  isLoading: boolean;
}

const PAGE_SIZE = 5;

function pickImage(images: any): string {
  if (!images) return "";
  if (typeof images === "string") return images;
  if (Array.isArray(images)) {
    const first = images[0];
    if (!first) return "";
    return typeof first === "string"
      ? first
      : first?.url || first?.imageUrl || "";
  }
  return "";
}

export const AdminServicesTable: React.FC<ServicesTableProps> = ({
  services,
  isLoading,
}) => {
  const router = useRouter();
  const queryClient = useQueryClient();
  // Seeing the queue (queue:read) isn't deciding it, as AdminReviewPanel.
  const canDecide = hasPermission(
    useAuthStore((s) => s.user),
    "queue:decide",
  );
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [expandedRow, setExpandedRow] = useState<string | null>(null);

  // Rows the admin has already acted on this session — hidden immediately
  // rather than waiting on a server refetch (which returns all statuses).
  const [removedIds, setRemovedIds] = useState<Set<string>>(new Set());
  const visibleServices = services.filter((s) => !removedIds.has(s.id));

  const [currentPage, setCurrentPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(visibleServices.length / PAGE_SIZE));
  useEffect(() => {
    if (currentPage > totalPages) setCurrentPage(totalPages);
  }, [totalPages, currentPage]);
  const paginatedServices = visibleServices.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  // Inline reject-reason state — same file, no separate modal component.
  const [rejectingService, setRejectingService] = useState<{
    id: string;
    name: string;
  } | null>(null);
  const [rejectReason, setRejectReason] = useState("");

  const approve = async (id: string) => {
    setUpdatingId(id);
    try {
      await api.patch(`/admin/services/${id}/approve`);
      toast.success("Service approved");
      setRemovedIds((prev) => new Set(prev).add(id));
      queryClient.invalidateQueries({ queryKey: ["admin-data", "services"] });
      router.refresh();
    } catch {
      toast.error("Failed to approve service");
    } finally {
      setUpdatingId(null);
    }
  };

  const openRejectDialog = (id: string, name: string) => {
    setRejectReason("");
    setRejectingService({ id, name });
  };

  const closeRejectDialog = () => {
    setRejectingService(null);
    setRejectReason("");
  };

  const confirmReject = async () => {
    if (!rejectingService) return;
    const trimmed = rejectReason.trim();
    if (trimmed.length < MIN_REJECTION_REASON_LENGTH) return;

    const id = rejectingService.id;
    setUpdatingId(id);
    try {
      await api.patch(`/admin/services/${id}/reject`, { reason: trimmed });
      toast.success("Service rejected");
      setRemovedIds((prev) => new Set(prev).add(id));
      queryClient.invalidateQueries({ queryKey: ["admin-data", "services"] });
      router.refresh();
      closeRejectDialog();
    } catch (err) {
      toast.error(getApiErrorMessage(err, "Failed to reject service"));
    } finally {
      setUpdatingId(null);
    }
  };

  if (isLoading) {
    return (
      <div className="glass-panel p-20 flex flex-col items-center justify-center rounded-[2rem] border border-white/5">
        <div className="w-10 h-10 border-4 border-accent/20 border-t-accent rounded-full animate-spin mb-4" />
        <p className="text-white/40 font-display text-sm tracking-widest uppercase">
          Fetching Services...
        </p>
      </div>
    );
  }

  return (
    <>
      {/* Inline reject-reason dialog — same file, no separate component */}
      {rejectingService && (
        <div
          className="fixed inset-0 z-999 flex items-center justify-center bg-black/70 backdrop-blur-sm"
          onClick={closeRejectDialog}
        >
          <DialogPanel
            label={`Reject ${rejectingService.name}`}
            onEscape={closeRejectDialog}
            className="bg-surface border border-white/10 rounded-2xl p-8 max-w-sm w-full mx-4 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-white font-bold text-lg">
              Reject &quot;{rejectingService.name}&quot;
            </h3>
            <p className="text-white/50 text-sm">
              Provide a reason for rejection (minimum{" "}
              {MIN_REJECTION_REASON_LENGTH} characters).
            </p>
            <div>
              <textarea
                value={rejectReason}
                onChange={(e) => setRejectReason(e.target.value)}
                placeholder="e.g. Pricing unclear, provider credentials could not be verified"
                rows={4}
                maxLength={REJECTION_REASON_MAX}
                disabled={updatingId === rejectingService.id}
                className="w-full bg-white/5 border border-white/10 rounded-xl p-3 text-white text-sm placeholder:text-white/30 focus:outline-none focus:border-red-500/50 resize-none disabled:opacity-50"
              />
              <p
                className={`text-[11px] mt-1.5 ${rejectReason.trim().length >= MIN_REJECTION_REASON_LENGTH ? "text-white/30" : "text-red-400/80"}`}
              >
                {rejectReason.trim().length >= MIN_REJECTION_REASON_LENGTH
                  ? `${rejectReason.trim().length} characters`
                  : `${MIN_REJECTION_REASON_LENGTH - rejectReason.trim().length} more character${MIN_REJECTION_REASON_LENGTH - rejectReason.trim().length === 1 ? "" : "s"} required`}
              </p>
            </div>
            <div className="flex gap-3 pt-1">
              <button
                onClick={confirmReject}
                disabled={
                  rejectReason.trim().length < MIN_REJECTION_REASON_LENGTH ||
                  updatingId === rejectingService.id
                }
                className="flex-1 py-2.5 rounded-xl bg-red-500/80 text-white font-bold text-sm hover:bg-red-500 transition disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:bg-red-500/80"
              >
                {updatingId === rejectingService.id
                  ? "Rejecting..."
                  : "Confirm Rejection"}
              </button>
              <button
                onClick={closeRejectDialog}
                disabled={updatingId === rejectingService.id}
                className="flex-1 py-2.5 rounded-xl bg-white/5 text-white/60 font-bold text-sm hover:bg-white/10 transition disabled:opacity-50"
              >
                Cancel
              </button>
            </div>
          </DialogPanel>
        </div>
      )}
      <div className="glass-panel rounded-[2rem] overflow-hidden border border-white/5 shadow-2xl">
        <div className="p-6 border-b border-white/5 flex justify-between items-center bg-white/2">
          <h3 className="text-xl font-display font-bold text-white flex items-center gap-2">
            <span className="material-symbols-outlined text-yellow-400">
              design_services
            </span>
            Services
          </h3>
          <span className="text-xs text-white/30">
            {visibleServices.length} total
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-white/5 text-text-muted text-[10px] uppercase tracking-[0.2em] bg-black/20">
                <th className="p-6 font-bold">Service</th>
                <th className="p-6 font-bold">Provider</th>
                <th className="p-6 font-bold">Category</th>
                <th className="p-6 font-bold">Location</th>
                <th className="p-6 font-bold">Price</th>
                <th className="p-6 font-bold">Details</th>
                <th className="p-6 font-bold text-right">Status</th>
              </tr>
            </thead>
            <tbody className="text-sm">
              {paginatedServices.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="p-12 text-center text-white/30 italic"
                  >
                    No services submitted yet
                  </td>
                </tr>
              ) : (
                paginatedServices.map((service, i) => (
                  <React.Fragment key={service.id ?? i}>
                    <tr className="border-b border-white/5 hover:bg-white/3 transition-colors group">
                      <td className="p-6">
                        <div className="flex items-center gap-4">
                          <div className="h-12 w-12 rounded-xl overflow-hidden border border-white/10 bg-white/5 shrink-0">
                            {pickImage(service.images) ? (
                              <img
                                src={pickImage(service.images)}
                                alt={service.name}
                                className="h-full w-full object-cover group-hover:scale-110 transition-transform duration-700"
                              />
                            ) : (
                              <div className="h-full w-full flex items-center justify-center">
                                <span className="material-symbols-outlined text-white/20 text-[24px]">
                                  design_services
                                </span>
                              </div>
                            )}
                          </div>
                          <div>
                            <p className="font-bold text-white group-hover:text-yellow-400 transition-colors">
                              {service.name}
                            </p>
                            <p className="text-[10px] text-white/30 font-mono">
                              {service.id?.slice(0, 8)}...
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="p-6">
                        <p className="font-bold text-white/90">
                          {service.owner?.name || service.user?.name || "—"}
                        </p>
                        <p className="text-[10px] text-white/30">
                          ID:{" "}
                          {(service.ownerId || service.userId || "").slice(
                            0,
                            8,
                          )}
                          ...
                        </p>
                      </td>
                      <td className="p-6">
                        <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-xs font-bold text-white/70 capitalize">
                          {service.category || "—"}
                        </span>
                      </td>
                      <td className="p-6 text-xs text-white/60">
                        {[service.city, service.country]
                          .filter(Boolean)
                          .join(", ") || "—"}
                      </td>
                      <td className="p-6 text-green-400 font-bold">
                        <Money amount={service.price || 0} />
                        <span className="text-white/30 font-normal text-[10px] ml-1">
                          /{rateUnit(service.billingRate)}
                        </span>
                      </td>
                      <td className="p-6">
                        <button
                          onClick={() =>
                            setExpandedRow(
                              expandedRow === service.id ? null : service.id,
                            )
                          }
                          className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border transition-all text-[10px] font-bold uppercase tracking-widest ${
                            expandedRow === service.id
                              ? "bg-yellow-500/20 text-yellow-400 border-yellow-500/30"
                              : "bg-white/5 border-white/10 text-white/50 hover:text-white"
                          }`}
                        >
                          {expandedRow === service.id ? "Close" : "Details"}
                          <span
                            className={`material-symbols-outlined text-[14px] transition-transform duration-300 ${expandedRow === service.id ? "rotate-180" : ""}`}
                          >
                            expand_more
                          </span>
                        </button>
                      </td>
                      <td className="p-6 text-right">
                        <div className="flex justify-end items-center gap-2">
                          {updatingId === service.id && (
                            <div className="w-4 h-4 border-2 border-accent/20 border-t-accent rounded-full animate-spin" />
                          )}
                          {canDecide && (
                            <>
                              <button
                                disabled={!!updatingId}
                                onClick={() =>
                                  openRejectDialog(service.id, service.name)
                                }
                                className="px-3 py-1.5 rounded-lg border border-red-500/30 bg-red-500/10 text-red-400 text-[10px] font-bold uppercase tracking-widest hover:bg-red-500/20 disabled:opacity-40 transition-all"
                              >
                                Reject
                              </button>
                              <button
                                disabled={!!updatingId}
                                onClick={() => approve(service.id)}
                                className="px-3 py-1.5 rounded-lg border border-green-500/30 bg-green-500/10 text-green-400 text-[10px] font-bold uppercase tracking-widest hover:bg-green-500/20 disabled:opacity-40 transition-all"
                              >
                                Approve
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>

                    {expandedRow === service.id && (
                      <tr className="bg-white/1">
                        <td
                          colSpan={7}
                          className="p-6 border-b border-white/5 animate-in fade-in duration-200"
                        >
                          <div className="grid grid-cols-2 md:grid-cols-3 gap-6 p-6 rounded-3xl bg-black/40 border border-white/5">
                            <div className="col-span-2">
                              <p className="text-[9px] uppercase font-bold text-yellow-400 tracking-[0.2em] mb-2">
                                Description
                              </p>
                              <p className="text-xs text-white/70 leading-relaxed">
                                {service.description ||
                                  "No description provided."}
                              </p>
                            </div>
                            <div>
                              <p className="text-[9px] uppercase font-bold text-yellow-400 tracking-[0.2em] mb-2">
                                Tags
                              </p>
                              <div className="flex flex-wrap gap-1">
                                {(service.tags || []).length > 0 ? (
                                  service.tags.map(
                                    (tag: string, idx: number) => (
                                      <span
                                        key={idx}
                                        className="px-2 py-0.5 rounded-full bg-white/5 text-white/60 text-[10px] border border-white/10"
                                      >
                                        {tag}
                                      </span>
                                    ),
                                  )
                                ) : (
                                  <span className="text-white/30 text-xs">
                                    —
                                  </span>
                                )}
                              </div>
                            </div>
                            <div className="col-span-3">
                              <p className="text-[9px] uppercase font-bold text-yellow-400 tracking-[0.2em] mb-3">
                                Uploaded Files (
                                {Array.isArray(service.images)
                                  ? service.images.length
                                  : 0}
                                )
                              </p>
                              {Array.isArray(service.images) &&
                              service.images.length > 0 ? (
                                <div className="flex gap-2 flex-wrap">
                                  {service.images.map(
                                    (img: any, idx: number) => {
                                      const src =
                                        typeof img === "string"
                                          ? img
                                          : img?.url || img?.imageUrl;
                                      const name =
                                        typeof img === "string"
                                          ? null
                                          : img?.name;
                                      const isPdf =
                                        name?.toLowerCase().endsWith(".pdf") ||
                                        src?.toLowerCase().endsWith(".pdf");

                                      if (!src) return null;

                                      return isPdf ? (
                                        <a
                                          key={idx}
                                          href={src}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="h-20 w-20 rounded-xl bg-white/5 border border-white/10 flex flex-col items-center justify-center gap-1 hover:border-yellow-400/50 transition group"
                                        >
                                          <span className="material-symbols-outlined text-[24px] text-red-400 group-hover:scale-110 transition-transform">
                                            picture_as_pdf
                                          </span>
                                          <span className="text-[8px] text-white/40 truncate max-w-15">
                                            {name || "File"}
                                          </span>
                                        </a>
                                      ) : (
                                        <a
                                          key={idx}
                                          href={src}
                                          target="_blank"
                                          rel="noopener noreferrer"
                                          className="relative group"
                                        >
                                          <img
                                            src={src}
                                            alt=""
                                            className="h-20 w-20 object-cover rounded-xl border border-white/10 group-hover:border-yellow-400/50 transition"
                                          />
                                          <div className="absolute inset-0 rounded-xl bg-black/50 opacity-0 group-hover:opacity-100 transition flex items-center justify-center">
                                            <span className="material-symbols-outlined text-white text-[18px]">
                                              open_in_new
                                            </span>
                                          </div>
                                        </a>
                                      );
                                    },
                                  )}
                                </div>
                              ) : (
                                <p className="text-xs text-white/30 italic">
                                  No files uploaded
                                </p>
                              )}
                            </div>
                          </div>
                        </td>
                      </tr>
                    )}
                  </React.Fragment>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="p-6 border-t border-white/5 flex justify-end items-center gap-1 bg-black/20">
            <button
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="px-2.5 py-1 rounded-lg border border-white/10 bg-white/5 text-white/60 text-[10px] font-bold hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              Prev
            </button>
            <span className="text-[10px] text-white/40 px-2 font-mono">
              {currentPage} / {totalPages}
            </span>
            <button
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="px-2.5 py-1 rounded-lg border border-white/10 bg-white/5 text-white/60 text-[10px] font-bold hover:bg-white/10 disabled:opacity-30 disabled:cursor-not-allowed transition-all"
            >
              Next
            </button>
          </div>
        )}
      </div>
    </>
  );
};
