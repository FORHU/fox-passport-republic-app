"use client";

import { useEffect, useRef, useState } from "react";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import api from "@/shared/lib/axios";
import { pollWhileVisible } from "@/shared/lib/realtime";

type Suggestion = {
  id: string;
  name: string;
  createdAt: string;
  suggestedBy: { id: string; name: string | null; username: string | null };
};

const QUEUE_KEY = ["admin-data", "provider-specialty-suggestions"];

function dateLabel(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      });
}

export default function AdminProviderSpecialtySuggestions() {
  const queryClient = useQueryClient();
  const [rejecting, setRejecting] = useState<Suggestion | null>(null);
  const [reason, setReason] = useState("");
  const reasonInput = useRef<HTMLTextAreaElement>(null);
  const rejectTrigger = useRef<HTMLButtonElement>(null);
  const queueHeading = useRef<HTMLHeadingElement>(null);
  const focusQueueAfterClose = useRef(false);
  const trimmedReason = reason.trim();
  const reasonValid =
    trimmedReason.length >= 10 && trimmedReason.length <= 1000;

  const queue = useQuery<Suggestion[]>({
    queryKey: QUEUE_KEY,
    queryFn: () =>
      api
        .get("/categories/provider-specialties/suggestions", {
          params: { status: "pending" },
        })
        .then((response) => response.data.data ?? []),
    refetchInterval: pollWhileVisible,
  });

  const refreshQueue = () =>
    queryClient.invalidateQueries({ queryKey: QUEUE_KEY });

  const approve = useMutation({
    mutationFn: (id: string) =>
      api.post(
        `/categories/provider-specialties/suggestions/${id}/approve`,
        {},
      ),
    onSuccess: () => {
      toast.success("Specialty added to the catalog");
      refreshQueue();
      queryClient.invalidateQueries({ queryKey: ["admin-data", "categories"] });
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message ?? "Could not approve suggestion",
      );
      refreshQueue();
    },
  });

  const reject = useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) => {
      return api.post(
        `/categories/provider-specialties/suggestions/${id}/reject`,
        { reason },
      );
    },
    onSuccess: (_response, { id }) => {
      queryClient.setQueryData<Suggestion[]>(QUEUE_KEY, (current) =>
        current?.filter((suggestion) => suggestion.id !== id),
      );
      focusQueueAfterClose.current = true;
      toast.success("Suggestion rejected");
      setRejecting(null);
      setReason("");
      refreshQueue();
    },
    onError: (error: any) => {
      toast.error(
        error?.response?.data?.message ?? "Could not reject suggestion",
      );
      refreshQueue();
    },
  });

  const openRejectDialog = (suggestion: Suggestion) => {
    setReason("");
    setRejecting(suggestion);
  };

  useEffect(() => {
    if (!rejecting) {
      if (focusQueueAfterClose.current) {
        focusQueueAfterClose.current = false;
        queueHeading.current?.focus();
      } else if (rejectTrigger.current?.isConnected) {
        rejectTrigger.current.focus();
      } else queueHeading.current?.focus();
    }
  }, [rejecting]);

  return (
    <section className="glass-card overflow-hidden rounded-[2rem] border border-white/5">
      <header className="border-b border-white/5 px-6 py-6 sm:px-8">
        <h1
          ref={queueHeading}
          tabIndex={-1}
          className="font-display text-2xl font-bold text-white focus:outline-none"
        >
          Provider specialty suggestions
        </h1>
        <p className="mt-1 text-sm text-white/50">
          Review requested specialties. Approved specialties are added to the
          provider catalog.
        </p>
      </header>

      {queue.isLoading ? (
        <p
          role="status"
          className="px-6 py-16 text-center text-sm text-white/50"
        >
          Loading suggestions…
        </p>
      ) : queue.isError ? (
        <div className="space-y-3 px-6 py-16 text-center text-sm text-red-300">
          <p>Couldn’t load specialty suggestions.</p>
          <button
            type="button"
            onClick={() => queue.refetch()}
            className="underline hover:text-white"
          >
            Try again
          </button>
        </div>
      ) : !queue.data?.length ? (
        <p className="px-6 py-16 text-center text-sm text-white/50">
          No pending specialty suggestions.
        </p>
      ) : (
        <ul className="divide-y divide-white/5">
          {queue.data.map((suggestion) => {
            const busy = approve.isPending || reject.isPending;
            return (
              <li
                key={suggestion.id}
                className="flex flex-col gap-4 px-6 py-5 sm:flex-row sm:items-center sm:justify-between sm:px-8"
              >
                <div className="min-w-0">
                  <h2 className="font-semibold text-white">
                    {suggestion.name}
                  </h2>
                  <p className="mt-1 text-xs text-white/50">
                    Suggested by{" "}
                    {suggestion.suggestedBy?.name ||
                      (suggestion.suggestedBy?.username
                        ? `@${suggestion.suggestedBy.username}`
                        : "a provider")}{" "}
                    · {dateLabel(suggestion.createdAt)}
                  </p>
                </div>
                <div className="flex shrink-0 gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => approve.mutate(suggestion.id)}
                    aria-label={`Approve ${suggestion.name}`}
                    className="rounded-xl bg-emerald-500/15 px-4 py-2 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Approve
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Reject ${suggestion.name}`}
                    onClick={(event) => {
                      rejectTrigger.current = event.currentTarget;
                      openRejectDialog(suggestion);
                    }}
                    className="rounded-xl bg-red-500/10 px-4 py-2 text-sm font-semibold text-red-200 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Reject
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <DialogPrimitive.Root
        open={Boolean(rejecting)}
        onOpenChange={(open) => {
          if (!open && !reject.isPending) {
            setRejecting(null);
            setReason("");
          }
        }}
      >
        <DialogPrimitive.Portal>
          <DialogPrimitive.Overlay className="fixed inset-0 z-[100] bg-black/70" />
          <DialogPrimitive.Content
            onOpenAutoFocus={(event) => {
              event.preventDefault();
              reasonInput.current?.focus();
            }}
            onEscapeKeyDown={(event) => {
              if (reject.isPending) event.preventDefault();
            }}
            onPointerDownOutside={(event) => {
              if (reject.isPending) event.preventDefault();
            }}
            className="fixed left-1/2 top-1/2 z-[101] max-h-[90vh] w-[calc(100%-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-3xl border border-white/10 bg-[#151515] p-6 shadow-2xl focus:outline-none sm:p-8"
          >
            <DialogPrimitive.Title className="font-display text-xl font-bold text-white">
              Reject “{rejecting?.name}”?
            </DialogPrimitive.Title>
            <DialogPrimitive.Description className="mt-2 text-sm text-white/50">
              The person who suggested it will receive this reason.
            </DialogPrimitive.Description>
            <label
              htmlFor="specialty-rejection-reason"
              className="mt-5 block text-sm font-medium text-white"
            >
              Reason for rejection
            </label>
            <textarea
              ref={reasonInput}
              id="specialty-rejection-reason"
              rows={5}
              maxLength={1200}
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              aria-describedby="specialty-rejection-help specialty-rejection-count"
              className="mt-2 w-full resize-y rounded-2xl border border-white/10 bg-white/5 p-3 text-sm text-white outline-none transition placeholder:text-white/30 focus:border-white/30"
              placeholder="Explain why this specialty cannot be added…"
            />
            <div className="mt-2 flex justify-between gap-4 text-xs text-white/45">
              <span id="specialty-rejection-help">
                Enter 10–1,000 characters. This will be shared with the
                requester.
              </span>
              <span
                id="specialty-rejection-count"
                aria-live="polite"
                className="shrink-0"
              >
                {trimmedReason.length}/1000
              </span>
            </div>
            <div className="mt-6 flex justify-end gap-3">
              <DialogPrimitive.Close asChild>
                <button
                  type="button"
                  disabled={reject.isPending}
                  onClick={() => setReason("")}
                  className="rounded-xl px-4 py-2 text-sm text-white/65 hover:bg-white/5 hover:text-white disabled:opacity-50"
                >
                  Cancel
                </button>
              </DialogPrimitive.Close>
              <button
                type="button"
                disabled={!reasonValid || reject.isPending}
                onClick={() => {
                  if (rejecting && reasonValid) {
                    reject.mutate({
                      id: rejecting.id,
                      reason: trimmedReason,
                    });
                  }
                }}
                className="rounded-xl bg-red-500/15 px-4 py-2 text-sm font-semibold text-red-200 hover:bg-red-500/25 disabled:cursor-not-allowed disabled:opacity-40"
              >
                {reject.isPending ? "Rejecting..." : "Reject suggestion"}
              </button>
            </div>
          </DialogPrimitive.Content>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </section>
  );
}
