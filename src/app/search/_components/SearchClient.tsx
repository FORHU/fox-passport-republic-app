"use client";

import Link from "next/link";
import { useSearchParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  keepPreviousData,
  useQuery,
  type UseQueryResult,
} from "@tanstack/react-query";
import SearchFilters, {
  EVENT_KINDS,
  FILTER_PARAMS,
} from "@/features/search/components/SearchFilters";
import {
  Sheet,
  SheetContent,
  SheetTitle,
  SheetTrigger,
} from "@/shared/components/ui/sheet";
import EventFoxerList from "@/features/search/components/EventFoxersSection";
import ProviderList from "@/features/search/components/ProviderList";
import SearchPagination from "@/features/search/components/SearchPagination";
import {
  ResultsEmpty,
  ResultsError,
} from "@/features/search/components/ResultsState";
import {
  fetchEventFoxers,
  fetchProviders,
  fetchGearFoxers,
  fetchServiceFoxers,
  type SectionResult,
} from "@/features/search/api/search";
import LandingHeader from "@/features/landing/components/sections/LandingHeader";
import { useAuthStore } from "@/shared/auth/useAuthStore";
import { Money } from "@/shared/components/ui/Money";
import { maxPriceParam } from "@/shared/lib/limits";
import { useProviderSpecialties } from "@/shared/api/providerSpecialties";
import { SEARCH_QUERY_MAX } from "@/shared/lib/limits";
import { ProductTour } from "@/shared/components/ui/ProductTour";
import { FOXERS_TOUR, FOXERS_TOUR_KEY } from "./foxersTour";

type TypeKey = "event_foxer" | "provider" | "gear" | "service";
/** "" is the All tab. */
type ViewKey = "" | TypeKey;

// Each kind of Foxer the directory lists. `preview` is how many the All tab
// shows; `perPage` is a page of that type's own tab.
const TYPES: Record<
  TypeKey,
  {
    tab: string;
    title: string;
    noun: string;
    description: string;
    icon: string;
    preview: number;
    perPage: number;
  }
> = {
  event_foxer: {
    tab: "Event Foxers",
    title: "Event Foxers",
    noun: "Event Foxers",
    description: "Plan and run your whole event, from the venue to the crew.",
    icon: "celebration",
    // Two columns at most, so previews and pages come in even rows.
    preview: 2,
    perPage: 8,
  },
  provider: {
    tab: "Providers",
    title: "Providers",
    noun: "Providers",
    description:
      "Photographers, DJs, caterers and more. Each Provider can offer services, gear or both.",
    icon: "person_search",
    preview: 2,
    perPage: 8,
  },
  gear: {
    tab: "Gear",
    title: "Gear",
    noun: "gear listings",
    description: "Sound, lighting, staging and furniture to rent.",
    icon: "speaker",
    preview: 4,
    perPage: 12,
  },
  service: {
    tab: "Services & Talent",
    title: "Services & Talent",
    noun: "service listings",
    description: "Catering, design, staffing and performers, booked by the job.",
    icon: "design_services",
    preview: 4,
    perPage: 12,
  },
};
const TYPE_KEYS = Object.keys(TYPES) as TypeKey[];
/** Gear and services are what a Provider offers, not kinds of Foxer, so they
 * sit under the Providers tab instead of beside it. */
const OFFERING_KEYS = ["provider", "service", "gear"] as const;
type OfferingKey = (typeof OFFERING_KEYS)[number];
const isOffering = (v: ViewKey): v is OfferingKey =>
  (OFFERING_KEYS as readonly string[]).includes(v);
/** The top tabs. `?type=gear` and `?type=service` still open the Providers tab. */
const VIEWS: ViewKey[] = ["", "event_foxer", "provider"];
/** What the All tab previews. */
const ALL_SECTIONS: TypeKey[] = ["event_foxer", "provider"];
const OFFERING_LABEL: Record<OfferingKey, string> = {
  provider: "All Providers",
  service: "Services & Talent",
  gear: "Gear",
};

const isType = (v: string | null): v is TypeKey =>
  !!v && (TYPE_KEYS as string[]).includes(v);

/** The top tab a view belongs to. */
const tabOf = (v: ViewKey): ViewKey => (isOffering(v) ? "provider" : v);
const tabId = (v: ViewKey) => `foxer-tab-${tabOf(v) || "all"}`;

function prefersReducedMotion() {
  return (
    typeof window !== "undefined" &&
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

/** One kind of Foxer: its heading, its list in every state, and (on its own
 * tab) its pagination. */
function TypeSection({
  type,
  query,
  preview,
  page,
  filtered,
  kindIgnored,
  specialtyIgnored = false,
  onSeeAll,
  onPageChange,
  onClear,
}: {
  type: TypeKey;
  query: UseQueryResult<SectionResult<any>>;
  preview: boolean;
  page: number;
  filtered: boolean;
  /** A kind-of-event filter is set, which this type doesn't support. */
  kindIgnored: boolean;
  /** A specialty filter is set, which only Providers support. */
  specialtyIgnored?: boolean;
  onSeeAll: () => void;
  onPageChange: (page: number) => void;
  onClear: () => void;
}) {
  const meta = TYPES[type];
  const items = query.data?.items ?? [];
  const total = query.data?.pagination?.total ?? 0;
  const totalPages = query.data?.pagination?.totalPages ?? 1;
  const firstLoad = query.isPending;
  const refetching = query.isFetching && !query.isPending;

  const from = (page - 1) * meta.perPage + 1;
  const to = Math.min(page * meta.perPage, total);

  return (
    <section aria-labelledby={`${type}-heading`} className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-2">
        <div>
          <h2
            id={`${type}-heading`}
            className="font-display text-2xl font-bold tracking-tight text-white sm:text-3xl"
          >
            {meta.title}
          </h2>
          <p className="mt-1 text-sm text-white/70">{meta.description}</p>
          {kindIgnored && (
            <p className="mt-1 text-xs text-white/60">
              The kind-of-event filter doesn&apos;t apply to {meta.noun}.
            </p>
          )}
          {specialtyIgnored && (
            <p className="mt-1 text-xs text-white/60">
              The specialty filter applies to Providers only.
            </p>
          )}
        </div>
        {preview
          ? total > meta.preview && (
              <button
                type="button"
                onClick={onSeeAll}
                className="group inline-flex items-center gap-1 text-sm font-bold text-(--accent-text) hover:underline"
              >
                See all {total} {meta.noun}
                <span
                  aria-hidden
                  className="material-symbols-outlined text-[18px] motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
                >
                  arrow_forward
                </span>
              </button>
            )
          : total > 0 && (
              <p className="text-sm tabular-nums text-white/60">
                Showing {from}–{to} of {total}
              </p>
            )}
      </div>

      {query.isError && items.length === 0 ? (
        <ResultsError what={meta.noun} onRetry={() => query.refetch()} />
      ) : !firstLoad && items.length === 0 ? (
        <ResultsEmpty what={meta.noun} filtered={filtered} onClear={onClear} />
      ) : (
        <div
          aria-busy={query.isFetching}
          className={`transition-opacity duration-200 ${refetching ? "opacity-60" : ""}`}
        >
          {type === "event_foxer" || type === "provider" ? (
            <EventFoxerList
              items={items}
              loading={firstLoad}
              skeletons={preview ? meta.preview : 4}
            />
          ) : (
            <ProviderList
              rows={items}
              loading={firstLoad}
              icon={meta.icon}
              skeletons={preview ? meta.preview : 6}
            />
          )}
        </div>
      )}

      {!preview && (
        <SearchPagination
          page={page}
          totalPages={totalPages}
          onPageChange={onPageChange}
          label={`${meta.title} pages`}
        />
      )}
    </section>
  );
}

export default function SearchClient() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const paramsStr = searchParams?.toString() || "";

  // Cut to the search box's limit, so a long `q` in a shared or hand-edited
  // link can't overflow the box, the chip or the API call.
  const q = (searchParams?.get("q") || "").slice(0, SEARCH_QUERY_MAX);
  const category = searchParams?.get("category") || "";
  const specialty = searchParams?.get("specialty") || "";
  const { data: specialties = [] } = useProviderSpecialties();
  // Filter on `city` only. `label` is the old map picker's display text — a
  // whole place name that matched no stored city.
  const city = searchParams?.get("city") || "";
  // A bad `maxPrice` in the URL (negative, over the cap, not a number) is ignored.
  const maxPrice = maxPriceParam(searchParams?.get("maxPrice"));
  const typeParam = searchParams?.get("type") ?? null;
  // An unknown type (e.g. the retired "event_template") is the All tab.
  const view: ViewKey = isType(typeParam) ? typeParam : "";
  const page = view ? Math.max(1, Number(searchParams?.get("page")) || 1) : 1;
  // The city from their onboarding address, for the "near me" shortcut.
  const homeCity = useAuthStore((s) => s.user?.city)?.trim() || "";

  const [filtersOpen, setFiltersOpen] = useState(false);
  const resultsRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});

  /** Writes params to the URL. A change starts again from page 1 unless the
   * change is the page itself. */
  const setParams = useCallback(
    (
      updates: Record<string, string | undefined>,
      { replace = false }: { replace?: boolean } = {},
    ) => {
      const params = new URLSearchParams(paramsStr);
      if (!("page" in updates)) params.delete("page");
      Object.entries(updates).forEach(([key, value]) => {
        if (value) params.set(key, value);
        else params.delete(key);
      });
      const qs = params.toString();
      const url = `/search${qs ? `?${qs}` : ""}`;
      if (replace) router.replace(url, { scroll: false });
      else router.push(url, { scroll: false });
    },
    [paramsStr, router],
  );

  // The search box keeps its own text while typing and writes it to the URL
  // after a pause. `pushedQ` is the last value it wrote, so a change to `q`
  // from anywhere else (a removed chip, Clear, back/forward) refills the box
  // without fighting the typing.
  const [searchQuery, setSearchQuery] = useState(q);
  const [pushedQ, setPushedQ] = useState(q);
  const [prevQ, setPrevQ] = useState(q);
  if (q !== prevQ) {
    setPrevQ(q);
    if (q !== pushedQ) setSearchQuery(q);
  }
  useEffect(() => {
    if (searchQuery === q) return;
    const timer = setTimeout(() => {
      setPushedQ(searchQuery);
      setParams({ q: searchQuery || undefined }, { replace: true });
    }, 400);
    return () => clearTimeout(timer);
  }, [searchQuery, q, setParams]);

  const filters = useMemo(
    () => ({
      ...(city && { city }),
      ...(category && { category }),
      ...(specialty && { specialty }),
      ...(maxPrice && { maxPrice }),
      ...(q && { q }),
    }),
    [city, category, specialty, maxPrice, q],
  );

  // Every type is always fetched, so each tab can show its total; only the
  // open type asks for a full page.
  const pageFor = (t: TypeKey) => (view === t ? page : 1);
  const limitFor = (t: TypeKey) =>
    view === t ? TYPES[t].perPage : TYPES[t].preview;
  const queryOptions = {
    staleTime: 1000 * 60 * 5,
    placeholderData: keepPreviousData,
  };

  const efQuery = useQuery({
    queryKey: ["search", "event_foxer", pageFor("event_foxer"), limitFor("event_foxer"), filters],
    queryFn: () =>
      fetchEventFoxers(pageFor("event_foxer"), limitFor("event_foxer"), filters),
    ...queryOptions,
  });
  const providerQuery = useQuery({
    queryKey: ["search", "provider", pageFor("provider"), limitFor("provider"), filters],
    queryFn: () =>
      fetchProviders(pageFor("provider"), limitFor("provider"), filters),
    ...queryOptions,
  });
  const gearQuery = useQuery({
    queryKey: ["search", "gear", pageFor("gear"), limitFor("gear"), filters],
    queryFn: () => fetchGearFoxers(pageFor("gear"), limitFor("gear"), filters),
    ...queryOptions,
  });
  const serviceQuery = useQuery({
    queryKey: ["search", "service", pageFor("service"), limitFor("service"), filters],
    queryFn: () =>
      fetchServiceFoxers(pageFor("service"), limitFor("service"), filters),
    ...queryOptions,
  });
  const queries: Record<TypeKey, UseQueryResult<SectionResult<any>>> = {
    event_foxer: efQuery,
    provider: providerQuery,
    gear: gearQuery,
    service: serviceQuery,
  };
  const totalOf = (t: TypeKey) => queries[t].data?.pagination?.total;

  const filtered = Boolean(q || category || specialty || city || maxPrice);

  const clearAll = () => {
    setSearchQuery("");
    setPushedQ("");
    setParams(Object.fromEntries(FILTER_PARAMS.map((k) => [k, undefined])));
  };

  // `name` is what the remove button says to a screen reader; `title` is the
  // full text, shown on hover when a long label is cut short.
  const chips: {
    key: string;
    name: string;
    label: React.ReactNode;
    title?: string;
    remove: () => void;
  }[] = [];
  if (q)
    chips.push({
      key: "q",
      name: `search "${q}"`,
      label: <>&ldquo;{q}&rdquo;</>,
      title: q,
      remove: () => {
        setSearchQuery("");
        setPushedQ("");
        setParams({ q: undefined });
      },
    });
  if (category)
    chips.push({
      key: "category",
      name: "kind of event",
      label: EVENT_KINDS.find((k) => k.value === category)?.label ?? category,
      remove: () => setParams({ category: undefined }),
    });
  if (specialty)
    chips.push({
      key: "specialty",
      name: "specialty",
      label: specialties.find((s) => s.slug === specialty)?.name ?? specialty,
      remove: () => setParams({ specialty: undefined }),
    });
  if (city)
    chips.push({
      key: "city",
      name: city,
      label: city,
      title: city,
      remove: () =>
        setParams({
          city: undefined,
          country: undefined,
          label: undefined,
          lat: undefined,
          lng: undefined,
        }),
    });
  if (maxPrice)
    chips.push({
      key: "maxPrice",
      name: "max price",
      label: (
        <>
          Up to <Money amount={maxPrice} />
        </>
      ),
      remove: () => setParams({ maxPrice: undefined }),
    });

  const selectView = (v: ViewKey) => setParams({ type: v || undefined });

  const onTabKeyDown = (e: React.KeyboardEvent, i: number) => {
    let next = -1;
    if (e.key === "ArrowRight") next = (i + 1) % VIEWS.length;
    else if (e.key === "ArrowLeft") next = (i - 1 + VIEWS.length) % VIEWS.length;
    else if (e.key === "Home") next = 0;
    else if (e.key === "End") next = VIEWS.length - 1;
    if (next < 0) return;
    e.preventDefault();
    tabRefs.current[VIEWS[next] || "all"]?.focus();
    selectView(VIEWS[next]);
  };

  const changePage = (p: number) => {
    setParams({ page: p > 1 ? String(p) : undefined });
    resultsRef.current?.scrollIntoView({
      behavior: prefersReducedMotion() ? "auto" : "smooth",
      block: "start",
    });
  };

  // Announced to screen readers when results change.
  const status = (() => {
    if (view) {
      const total = totalOf(view);
      return total === undefined ? "" : `${total} ${TYPES[view].noun}`;
    }
    const [events, providers] = ALL_SECTIONS.map(totalOf);
    if (events === undefined || providers === undefined) return "";
    return `${events} Event Foxers and ${providers} Providers`;
  })();

  return (
    <div className="relative min-h-screen bg-surface text-white">
      <LandingHeader onSignIn={() => useAuthStore.getState().openLogin()} />

      {/* Top padding clears the fixed nav above */}
      <div className="mx-auto max-w-7xl px-4 pb-28 pt-20 sm:px-8 sm:pb-16 sm:pt-32">
        <header className="max-w-3xl">
          <h1 className="font-display text-4xl font-bold tracking-tight text-white sm:text-5xl">
            Foxers
          </h1>
          <p className="mt-3 text-base leading-relaxed text-white/70">
            The people who supply events. Event Foxers plan and run the whole
            night, and Providers rent out equipment and cover catering,
            design, staffing and performances.
          </p>
          <div
            role="search"
            data-tour="foxers-search"
            className="relative mt-6"
          >
            <label htmlFor="foxer-search" className="sr-only">
              Search Foxers
            </label>
            <span
              aria-hidden
              className="material-symbols-outlined pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-[20px] text-white/60"
            >
              search
            </span>
            <input
              id="foxer-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              maxLength={SEARCH_QUERY_MAX}
              placeholder="Search by name, service or city"
              autoComplete="off"
              className="h-12 w-full rounded-full border border-white/15 bg-white/5 pl-12 pr-12 text-base text-white placeholder:text-white/60 focus:border-accent/60 focus:bg-white/10 focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
                className="absolute right-2 top-1/2 flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
              >
                <span aria-hidden className="material-symbols-outlined text-[20px]">
                  close
                </span>
              </button>
            )}
          </div>
        </header>

        <div
          data-tour="foxers-kinds"
          className="mt-8 flex flex-wrap items-end justify-between gap-x-6 gap-y-2 border-b border-white/10"
        >
          <div className="-mb-px min-w-0 max-w-full overflow-x-auto hide-scrollbar mask-[linear-gradient(to_right,black_85%,transparent)] sm:mask-none">
            <div role="tablist" aria-label="Kind of Foxer" className="flex gap-1 pr-6 sm:pr-0">
              {VIEWS.map((v, i) => {
                const selected = v === tabOf(view);
                const total = v ? totalOf(v) : undefined;
                return (
                  <button
                    key={v || "all"}
                    ref={(el) => {
                      tabRefs.current[v || "all"] = el;
                    }}
                    type="button"
                    role="tab"
                    id={tabId(v)}
                    aria-selected={selected}
                    aria-controls="foxer-results"
                    tabIndex={selected ? 0 : -1}
                    onClick={() => selectView(v)}
                    onKeyDown={(e) => onTabKeyDown(e, i)}
                    className={`flex shrink-0 items-center gap-2 whitespace-nowrap border-b-2 px-4 py-3 text-sm font-bold transition-colors ${
                      selected
                        ? "border-accent text-white"
                        : "border-transparent text-white/60 hover:text-white"
                    }`}
                  >
                    {v ? TYPES[v].tab : "All"}
                    {total !== undefined && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs tabular-nums ${
                          selected ? "bg-accent text-black" : "bg-white/10 text-white/70"
                        }`}
                      >
                        {total}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
          <Link
            href="/packages"
            className="group mb-3 inline-flex items-center gap-1 text-sm font-bold text-white/70 hover:text-white"
          >
            Ready-made events
            <span
              aria-hidden
              className="material-symbols-outlined text-[18px] motion-safe:transition-transform motion-safe:group-hover:translate-x-0.5"
            >
              arrow_forward
            </span>
          </Link>
        </div>

        <div className="mt-6 flex flex-col gap-8 lg:flex-row">
          {/* Sidebar — desktop only (>= 1024px) */}
          <aside
            data-tour="foxers-filters"
            className="sticky top-32 hidden w-72 shrink-0 self-start lg:block xl:w-80"
          >
            <SearchFilters />
          </aside>

          <div className="min-w-0 flex-1">
            <div className="mb-6 flex flex-wrap items-center gap-2">
              <Sheet open={filtersOpen} onOpenChange={setFiltersOpen}>
                <SheetTrigger asChild>
                  <button
                    type="button"
                    data-tour="foxers-filters"
                    className="flex items-center gap-1.5 rounded-full border border-white/15 bg-white/5 px-4 py-2 text-sm font-bold text-white lg:hidden"
                  >
                    <span aria-hidden className="material-symbols-outlined text-[18px]">
                      tune
                    </span>
                    Filters
                    {chips.length > 0 && (
                      <span className="rounded-full bg-accent px-1.5 text-xs text-black">
                        {chips.length}
                        <span className="sr-only"> active</span>
                      </span>
                    )}
                  </button>
                </SheetTrigger>
                {/* SearchFilters has its own close button next to the title. */}
                <SheetContent
                  side="bottom"
                  showCloseButton={false}
                  className="max-h-[90vh] overflow-y-auto rounded-t-3xl border-white/10 bg-surface p-4 sm:p-6"
                >
                  <SheetTitle className="sr-only">Filters</SheetTitle>
                  <SearchFilters onClose={() => setFiltersOpen(false)} />
                </SheetContent>
              </Sheet>

              {/* One tap to scope to their own city — offered, not forced, so
                  a search meant to cover everywhere isn't quietly narrowed. */}
              {!city && homeCity && (
                <button
                  type="button"
                  onClick={() => setParams({ city: homeCity })}
                  className="inline-flex items-center gap-1.5 rounded-full border border-accent/30 bg-accent/10 px-3 py-2 text-sm font-bold text-(--accent-text) transition-colors hover:bg-accent/20"
                >
                  <span aria-hidden className="material-symbols-outlined text-[16px]">
                    near_me
                  </span>
                  Show results near {homeCity}
                </button>
              )}

              {chips.length > 0 && (
                <ul aria-label="Active filters" className="flex min-w-0 max-w-full flex-wrap items-center gap-2">
                  {chips.map((chip) => (
                    <li key={chip.key} className="min-w-0 max-w-full">
                      <span className="inline-flex max-w-full items-center gap-1 rounded-full border border-white/15 bg-white/5 py-1 pl-3 pr-1 text-sm text-white">
                        {/* A long search or city is cut with an ellipsis so the
                            chip never pushes the page wider than the screen. */}
                        <span title={chip.title} className="min-w-0 max-w-64 truncate sm:max-w-xs">
                          {chip.label}
                        </span>
                        <button
                          type="button"
                          onClick={chip.remove}
                          aria-label={`Remove filter: ${chip.name}`}
                          className="flex h-7 w-7 items-center justify-center rounded-full text-white/60 hover:bg-white/10 hover:text-white"
                        >
                          <span aria-hidden className="material-symbols-outlined text-[16px]">
                            close
                          </span>
                        </button>
                      </span>
                    </li>
                  ))}
                  <li>
                    <button
                      type="button"
                      onClick={clearAll}
                      className="px-2 py-1 text-sm font-bold text-white/70 underline-offset-4 hover:text-white hover:underline"
                    >
                      Clear all
                    </button>
                  </li>
                </ul>
              )}
            </div>

            <p aria-live="polite" className="sr-only">
              {status}
            </p>

            <div
              ref={resultsRef}
              id="foxer-results"
              data-tour="foxers-results"
              role="tabpanel"
              aria-labelledby={tabId(view)}
              className="scroll-mt-32 space-y-14"
            >
              {isOffering(view) && (
                <div
                  role="group"
                  aria-label="Provider offerings"
                  className="flex flex-wrap gap-2"
                >
                  {OFFERING_KEYS.map((o) => {
                    const on = o === view;
                    const total = totalOf(o);
                    return (
                      <button
                        key={o}
                        type="button"
                        aria-pressed={on}
                        onClick={() => selectView(o)}
                        className={`inline-flex min-h-11 items-center gap-2 rounded-full border px-4 text-sm font-bold transition-colors ${
                          on
                            ? "border-accent bg-accent text-black"
                            : "border-white/15 bg-white/5 text-white/70 hover:text-white"
                        }`}
                      >
                        {OFFERING_LABEL[o]}
                        {total !== undefined && (
                          <span className="tabular-nums opacity-70">{total}</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
              {(view ? [view] : ALL_SECTIONS).map((t) => (
                <TypeSection
                  key={t}
                  type={t}
                  query={queries[t]}
                  preview={!view}
                  page={pageFor(t)}
                  filtered={filtered}
                  kindIgnored={Boolean(category) && t !== "event_foxer"}
                  specialtyIgnored={Boolean(specialty) && t !== "provider"}
                  onSeeAll={() => selectView(t)}
                  onPageChange={changePage}
                  onClear={clearAll}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
      <ProductTour tourKey={FOXERS_TOUR_KEY} steps={FOXERS_TOUR} />
    </div>
  );
}
