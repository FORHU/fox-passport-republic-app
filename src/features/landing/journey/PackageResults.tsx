"use client";

import { packageBillingLabel } from "@/shared/lib/packageBilling";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { useQuery } from "@tanstack/react-query";
import api from "@/shared/lib/axios";
import { Money } from "@/shared/components/ui/Money";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { signUpThen } from "@/shared/auth/returnTo";
import { EVENT_TYPES, HeroSearch } from "./booking";
import type { LandingEvent } from "./data";

const formatDate = (value: string) => {
  const d = new Date(`${value}T00:00:00`);
  return Number.isNaN(d.getTime())
    ? ""
    : new Intl.DateTimeFormat(undefined, {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      }).format(d);
};

function PackageCard({ pkg, date }: { pkg: LandingEvent; date?: string }) {
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const photo = pkg.images?.find((image) => image.url)?.url;
  const place = [pkg.targetCity, pkg.targetCountry].filter(Boolean).join(", ");

  // Booking needs an account; signed out, the account is created right here,
  // with this package beside the form, and the booking continues after.
  const reserve = () => {
    const path = `/booking/config?templateId=${pkg.id}`;
    if (user) router.push(path);
    else
      signUpThen(path, {
        title: pkg.name,
        image: photo,
        place,
        date,
        price: pkg.estimatedTotal,
      });
  };

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-listing-edge bg-listing shadow-sm transition-colors hover:border-listing-edge-hover">
      {/* The photo is absolutely positioned so its own proportions can't
          stretch the box: every card's photo is 4:3, cropped to fill. */}
      <div className="relative aspect-[4/3] shrink-0 overflow-hidden bg-white/10">
        {photo && (
          <img
            src={photo}
            alt=""
            loading="lazy"
            decoding="async"
            className="absolute inset-0 h-full w-full object-cover"
          />
        )}
      </div>
      <div className="flex flex-1 flex-col p-5">
        {place && (
          <p className="font-landing-mono text-xs font-bold uppercase tracking-[0.16em] text-white/60">
            {place}
          </p>
        )}
        <h2 className="mt-1 text-xl font-bold text-white">{pkg.name}</h2>
        <p className="mt-3 text-sm text-white/65">
          {pkg.estimatedTotal ? (
            <>
              <span className="text-lg font-bold text-white">
                <Money amount={pkg.estimatedTotal} />
              </span>{" "}
              {packageBillingLabel(pkg.billing)}
            </>
          ) : (
            "Price on request"
          )}
        </p>
        <div className="mt-auto flex items-center justify-between gap-3 pt-5">
          <Link
            href={`/event/${pkg.id}`}
            className="py-2 text-sm font-bold text-white/70 underline-offset-4 hover:text-white hover:underline"
          >
            View details
          </Link>
          <button
            type="button"
            onClick={reserve}
            className="cursor-pointer rounded-full bg-accent px-6 py-3 text-sm font-extrabold text-black transition-transform active:scale-[0.98]"
          >
            Reserve
          </button>
        </div>
      </div>
    </article>
  );
}

/**
 * Package results for the hero search (what / where / when). Open to anyone:
 * prices first, an account only at Reserve. The API filters by kind and city;
 * the date isn't a filter, so availability is confirmed when they reserve.
 */
export default function PackageResults() {
  const router = useRouter();
  const params = useSearchParams();
  const category = params.get("category") ?? "";
  const city = params.get("city") ?? "";
  const startDate = params.get("startDate") ?? "";
  const date = startDate ? formatDate(startDate) : "";
  const kind = EVENT_TYPES.find((t) => t.value === category)?.label;

  /** Drops the given params and keeps every other one, the date included. */
  const widen = (...keys: string[]) => {
    const next = new URLSearchParams(params.toString());
    keys.forEach((k) => next.delete(k));
    router.push(`/packages${next.toString() ? `?${next}` : ""}`, {
      scroll: false,
    });
  };
  const clearLocation = () => widen("city", "label");

  const { data, isPending, isError, refetch, isFetching } = useQuery({
    queryKey: ["packages", category, city],
    queryFn: async () => {
      const res = await api.get("/event-templates/browse", {
        params: {
          category: category || undefined,
          city: city || undefined,
          limit: 24,
        },
      });
      return (res.data?.data ?? []) as LandingEvent[];
    },
  });
  const packages = data ?? [];

  const summary = [
    `${kind ?? "Any event"}${city ? ` in ${city}` : ""}`,
    date && `for ${date}`,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <>
      {/* What this page is, and where to go for one person instead (WUIX-02). */}
      <p className="mb-8 max-w-2xl text-sm leading-relaxed text-white/70">
        Event packages are ready-made events: a venue, gear and crew put
        together by an Event Foxer, at one price. Need just one photographer, DJ
        or piece of gear?{" "}
        <Link
          href="/search"
          className="font-bold text-white underline underline-offset-4 hover:text-accent"
        >
          Browse Foxers
        </Link>
        .
      </p>
      <p className="font-landing-mono text-xs font-bold uppercase tracking-[0.2em] text-white/60">
        Your search
      </p>
      <div className="mt-2 flex flex-wrap items-center gap-3">
        <p className="text-lg text-white">{summary}</p>
        {city && (
          <button
            type="button"
            onClick={clearLocation}
            className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-white/20 bg-white/10 px-3 py-1 text-xs font-semibold text-white/90 transition-colors hover:bg-white/20"
          >
            <span>Clear location</span>
            <span aria-hidden>×</span>
          </button>
        )}
      </div>
      {/* key: a new search remounts it with the new values. */}
      <HeroSearch
        key={`${category}|${city}|${startDate}`}
        initial={{ what: category, where: city, when: startDate }}
        onClearCity={city ? clearLocation : undefined}
      />

      <h1 className="font-landing-display mt-12 text-3xl text-white sm:text-4xl">
        {isPending
          ? "Finding packages…"
          : packages.length > 0
            ? `${packages.length} ${packages.length === 1 ? "package fits" : "packages fit"} your night`
            : "No packages match yet"}
      </h1>
      {date && (
        <p className="mt-2 text-sm text-white/60">
          Packages aren&apos;t filtered by date. Availability for {date} is
          confirmed when you reserve.
        </p>
      )}

      {isPending && (
        <div
          className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3"
          role="status"
          aria-busy="true"
          aria-label="Loading packages"
        >
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="aspect-[4/5] animate-pulse rounded-2xl border border-listing-edge bg-listing"
            />
          ))}
        </div>
      )}

      {!isPending && packages.length === 0 && (
        <div className="mt-8 rounded-2xl border border-listing-edge bg-listing p-8 text-center">
          {isError ? (
            <>
              <p className="text-white/80">
                We couldn&apos;t load packages. Check your connection and try
                again.
              </p>
              <button
                type="button"
                onClick={() => refetch()}
                disabled={isFetching}
                className="mt-5 inline-flex cursor-pointer rounded-full bg-accent px-6 py-3 text-sm font-extrabold text-black disabled:opacity-60"
              >
                {isFetching ? "Trying again…" : "Try again"}
              </button>
            </>
          ) : (
            <>
              <p className="text-white/80">
                {city || category
                  ? "Nothing matches all of that yet. Widen the search:"
                  : "No packages are open to book right now."}
              </p>
              <div className="mt-5 flex flex-wrap justify-center gap-3">
                {city && (
                  <button
                    type="button"
                    onClick={clearLocation}
                    className="inline-flex cursor-pointer rounded-full bg-accent px-6 py-3 text-sm font-extrabold text-black"
                  >
                    Any city
                  </button>
                )}
                {category && (
                  <button
                    type="button"
                    onClick={() => widen("category")}
                    className="inline-flex cursor-pointer rounded-full border border-white/20 px-6 py-3 text-sm font-bold text-white hover:bg-white/10"
                  >
                    Any kind of event
                  </button>
                )}
                <Link
                  href="/search"
                  className="inline-flex rounded-full border border-white/20 px-6 py-3 text-sm font-bold text-white hover:bg-white/10"
                >
                  Browse Foxers instead
                </Link>
              </div>
            </>
          )}
        </div>
      )}

      {packages.length > 0 && (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
          {packages.map((pkg) => (
            <PackageCard key={pkg.id} pkg={pkg} date={date || undefined} />
          ))}
        </div>
      )}
    </>
  );
}
