"use client";

import React from "react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { MapPin } from "lucide-react";
import { toast } from "sonner";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import WaitlistButton from "./WaitlistButton";
import { useMyWaitlist, useWaitlistChange } from "../hooks/useWaitlist";
import type { WaitlistMembership } from "../hooks/useWaitlist";

function WaitlistMembershipCard({
  membership,
}: {
  membership: WaitlistMembership;
}) {
  const change = useWaitlistChange(membership.templateId);
  const template = membership.template;
  const location = [
    template.targetCity ?? template.place?.city,
    template.targetState ?? template.place?.state,
    template.targetCountry ?? template.place?.country,
  ]
    .filter(Boolean)
    .join(", ");
  const image = template.images.find((item) => item.url);

  const leave = () =>
    change.mutate(membership.id, {
      onSuccess: () => toast.success("You left the waitlist."),
    });

  return (
    <article className="flex gap-4 rounded-2xl border border-white/10 bg-white/5 p-4 sm:p-5">
      {image ? (
        <Image
          src={image.url}
          alt=""
          width={96}
          height={96}
          className="h-24 w-24 shrink-0 rounded-xl object-cover"
        />
      ) : (
        <div
          aria-hidden="true"
          className="h-24 w-24 shrink-0 rounded-xl bg-white/10"
        />
      )}
      <div className="min-w-0 flex-1 space-y-3">
        <div className="space-y-2">
          {template.category && (
            <p className="text-xs font-semibold uppercase tracking-wide text-accent">
              {template.category}
            </p>
          )}
          <h2 className="text-xl font-bold">
            <Link
              href={`/booking/config?templateId=${encodeURIComponent(template.id)}`}
              className="rounded-sm underline decoration-white/30 underline-offset-4 hover:text-accent focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-accent"
            >
              {template.name}
            </Link>
          </h2>
          {template.description && (
            <p className="text-sm text-text-muted">{template.description}</p>
          )}
          {(template.place?.name || location) && (
            <p className="flex items-center gap-2 text-sm text-text-muted">
              <MapPin aria-hidden="true" className="h-4 w-4 shrink-0" />
              <span>
                {[template.place?.name, location].filter(Boolean).join(" · ")}
              </span>
            </p>
          )}
        </div>

        {change.isError && (
          <p role="alert" className="text-sm text-red-300">
            We couldn’t update this membership. Try again.
          </p>
        )}
        <button
          type="button"
          onClick={leave}
          disabled={change.isPending}
          className="rounded-xl border border-white/25 px-4 py-2 text-sm font-semibold hover:border-white/50 disabled:opacity-60"
        >
          {change.isPending
            ? "Leaving…"
            : change.isError
              ? "Try again"
              : "Leave waitlist"}
        </button>
      </div>
    </article>
  );
}

export default function WaitlistPageClient() {
  const templateId = useSearchParams().get("templateId");
  const {
    isAuthenticated,
    isLoading: isAuthLoading,
    user,
    openLogin,
  } = useAuthStore();
  const memberships = useMyWaitlist(!templateId);

  return (
    <main className="mx-auto max-w-lg space-y-5 px-5 pt-32 pb-24">
      <h1 className="text-3xl font-display font-bold">Waitlist</h1>
      {templateId ? (
        <Link
          href={`/booking/config?templateId=${encodeURIComponent(templateId)}`}
          className="block text-accent underline"
        >
          View package and check availability
        </Link>
      ) : (
        <section aria-label="Your waitlist" className="space-y-5">
          <div>
            <h2 className="text-xl font-bold">Your waitlist</h2>
            <p className="mt-1 text-sm text-text-muted">
              See the packages you’ve joined and manage your memberships.
            </p>
          </div>

          {isAuthLoading || (isAuthenticated && !user?.id) ? (
            <p role="status" className="py-6 text-center text-text-muted">
              Checking your sign-in status…
            </p>
          ) : !isAuthenticated || !user?.id ? (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5">
              <p className="text-text-muted">
                Sign in to see and manage your waitlist memberships.
              </p>
              <button
                type="button"
                onClick={() => openLogin()}
                className="rounded-xl bg-accent px-4 py-3 font-bold text-black"
              >
                Sign in to view your waitlist
              </button>
            </div>
          ) : memberships.isPending ? (
            <p role="status" className="py-6 text-center text-text-muted">
              Loading your waitlist…
            </p>
          ) : memberships.isError && !memberships.data ? (
            <div className="space-y-3 rounded-2xl border border-white/10 bg-white/5 p-5 text-center">
              <p role="alert">We couldn’t load your waitlist.</p>
              <button
                type="button"
                onClick={() => void memberships.refetch()}
                disabled={memberships.isFetching}
                className="rounded-xl border border-white/25 px-4 py-2 font-semibold disabled:opacity-60"
              >
                {memberships.isFetching ? "Trying again…" : "Try again"}
              </button>
            </div>
          ) : (
            <div className="space-y-4">
              {memberships.isError && (
                <div role="alert" className="space-y-2 text-sm text-red-300">
                  <p>Your latest waitlist details couldn’t be refreshed.</p>
                  <button
                    type="button"
                    onClick={() => void memberships.refetch()}
                    disabled={memberships.isFetching}
                    className="underline underline-offset-4 disabled:opacity-60"
                  >
                    Try again
                  </button>
                </div>
              )}
              {memberships.isFetching && (
                <p role="status" className="text-sm text-text-muted">
                  Refreshing your waitlist…
                </p>
              )}
              {memberships.data?.length ? (
                memberships.data.map((membership) => (
                  <WaitlistMembershipCard
                    key={membership.id}
                    membership={membership}
                  />
                ))
              ) : (
                <div className="rounded-2xl border border-white/10 bg-white/5 p-5">
                  <p className="font-semibold">
                    You haven’t joined a waitlist yet.
                  </p>
                  <p className="mt-2 text-sm text-text-muted">
                    Browse packages and join a waitlist when a package is full.
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      )}
      {templateId && (
        <WaitlistButton key={templateId} templateId={templateId} />
      )}
      <Link
        className="inline-block font-semibold text-accent underline"
        href="/packages"
      >
        Browse packages
      </Link>
    </main>
  );
}
