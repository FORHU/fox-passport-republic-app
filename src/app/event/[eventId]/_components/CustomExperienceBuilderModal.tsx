"use client";

import { DialogPanel } from "@/shared/components/ui/DialogPanel";
import React, { useState, useEffect } from "react";
import { useQuery } from "@tanstack/react-query";
import { fetchPackageExtraPrices } from "@/features/event/api/marketplaceItems";
import {
  useExperienceBuilderData,
  type LiveService,
} from "@/features/venue/hooks/useExperienceBuilderData";
import type { EventTemplateDetail } from "@/features/event/api/event-templates";
import { Money } from "@/shared/components/ui/Money";
import { categoryLabel } from "@/shared/lib/categoryLabel";
import {
  CUSTOM_REQUEST_EMAIL,
  customRequestEmail,
  packageItemIds,
  packageNeeds,
  providersFrom,
} from "./customExperience";

const SERVICE_CATEGORIES = [
  { id: "providers", label: "Providers", icon: "person_search" },
  { id: "catering", label: "Food & Drink", icon: "restaurant" },
  { id: "tech", label: "Tech & AV", icon: "speaker" },
  { id: "decor", label: "Decor & Style", icon: "palette" },
  { id: "media", label: "Photo & Video", icon: "videocam" },
];

export interface CustomExperienceBuilderModalProps {
  isOpen: boolean;
  onClose: () => void;
  /** The package's price, the starting point of the estimate. */
  venuePrice: number;
  /** The package being customised: its services, gear and providers. */
  template?: EventTemplateDetail | null;
}

/**
 * Design Custom Experience (app#467). Starts from the package as it is: its
 * services and gear are selected and its providers chosen. The Citizen may
 * choose other providers, but doesn't have to (the Event Foxer can), and can
 * ask for anything that isn't on FoxPassport in their own words. The request
 * goes out as an email the Citizen sends; nothing is booked or charged here.
 */
export function CustomExperienceBuilderModal({
  isOpen,
  onClose,
  venuePrice,
  template,
}: CustomExperienceBuilderModalProps) {
  const [activeCategory, setActiveCategory] = useState("providers");
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [chosenProviderIds, setChosenProviderIds] = useState<Set<string>>(
    new Set(),
  );
  const [expandedProvider, setExpandedProvider] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [notes, setNotes] = useState("");
  const [isSent, setIsSent] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);

  const { itemsByCategory } = useExperienceBuilderData(isOpen);
  const allItems: LiveService[] = Object.values(itemsByCategory).flat();
  // What each listing adds to this package, fees included, from the API: its
  // own price is what the Supplier earns, not what the Citizen pays.
  const ids = (kind: LiveService["kind"]) =>
    allItems.filter((i) => i.kind === kind).map((i) => i.id);
  const gearIds = ids("gear");
  const serviceIds = ids("service");
  const { data: prices, isError: pricesFailed } = useQuery({
    queryKey: ["packageExtraPrices", template?.id, gearIds, serviceIds],
    queryFn: async () => {
      const [gear, services] = await Promise.all([
        fetchPackageExtraPrices(template!.id, "asset", gearIds),
        fetchPackageExtraPrices(template!.id, "service", serviceIds),
      ]);
      return new Map([...gear, ...services]);
    },
    enabled: isOpen && !!template?.id && allItems.length > 0,
  });
  const fullPrice = (id: string) => prices?.get(id);
  const providers = providersFrom(allItems, template);
  const inPackage = packageItemIds(template);
  const needs = packageNeeds(template);
  const templateId = template?.id;
  const providerKey = providers
    .filter((p) => p.inPackage)
    .map((p) => p.id)
    .join(",");

  // Each opening starts from the package as it is.
  useEffect(() => {
    if (!isOpen) return;
    setSelectedIds(packageItemIds(template));
    setIsSent(false);
    setNotes("");
    // `template` is read once per package; its id is the dependency.
  }, [isOpen, templateId]);

  // The package's providers start chosen, once their listings have loaded.
  useEffect(() => {
    if (!isOpen) return;
    setChosenProviderIds(new Set(providerKey ? providerKey.split(",") : []));
  }, [isOpen, providerKey]);

  // Prevent background scroll when open
  useEffect(() => {
    if (isOpen) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "unset";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, [isOpen]);

  if (!isOpen) return null;

  const toggleItem = (id: string) =>
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const toggleProvider = (id: string) =>
    setChosenProviderIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const extras = allItems.filter(
    (i) => selectedIds.has(i.id) && !inPackage.has(i.id),
  );
  const leftOut = allItems.filter(
    (i) => inPackage.has(i.id) && !selectedIds.has(i.id),
  );
  const chosenProviders = providers.filter((p) => chosenProviderIds.has(p.id));
  // Only a complete total is shown, in the package's own currency.
  const unpriced = extras.some((i) => {
    const price = fullPrice(i.id);
    return !price || price.currency.toUpperCase() !== "PHP";
  });
  const estimate =
    venuePrice +
    extras.reduce((sum, i) => sum + (fullPrice(i.id)?.amount ?? 0), 0);
  const noPrice = prices || pricesFailed ? "To be confirmed" : "...";
  const estimateText = unpriced ? noPrice : <Money amount={estimate} />;
  const extraPrice = (id: string) => {
    const price = fullPrice(id);
    return price ? <Money amount={price.amount} from={price.currency} /> : null;
  };
  const email = customRequestEmail({
    template,
    items: allItems,
    selectedIds,
    chosenProviders,
    notes,
  });

  const filteredItems = (itemsByCategory[activeCategory] || []).filter(
    (s) =>
      !searchQuery || s.name.toLowerCase().includes(searchQuery.toLowerCase()),
  );
  const tabHasPackageItem = (tab: string) =>
    (itemsByCategory[tab] || []).some((i) => inPackage.has(i.id));

  // Drag an item onto "Your request" to add it.
  const handleDragStart = (e: React.DragEvent, id: string) => {
    e.dataTransfer.setData("id", id);
    e.dataTransfer.effectAllowed = "copy";
  };
  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(true);
    e.dataTransfer.dropEffect = "copy";
  };
  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
  };
  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragOver(false);
    const id = e.dataTransfer.getData("id");
    if (id && !selectedIds.has(id)) toggleItem(id);
  };

  const itemCard = (svc: LiveService) => {
    const on = selectedIds.has(svc.id);
    return (
      <button
        type="button"
        key={svc.id}
        draggable
        onDragStart={(e) => handleDragStart(e, svc.id)}
        onClick={() => toggleItem(svc.id)}
        aria-pressed={on}
        className={`w-full text-left p-4 rounded-2xl border transition-all cursor-pointer flex gap-4 ${
          on
            ? "bg-accent/10 border-accent text-white"
            : "bg-white/5 border-white/5 hover:border-white/20 text-white/80"
        }`}
      >
        <div className="h-14 w-14 rounded-xl bg-white/5 flex items-center justify-center text-accent shrink-0">
          <span className="material-symbols-outlined text-3xl">
            {svc.icon || "inventory_2"}
          </span>
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex justify-between items-start gap-2">
            <h4 className="font-bold text-white text-sm">{svc.name}</h4>
            <span className="text-xs font-bold text-accent shrink-0">
              {!inPackage.has(svc.id) && extraPrice(svc.id)}
            </span>
          </div>
          <p className="text-[11px] text-white/50 mt-0.5">
            {svc.rawCategory ? categoryLabel(svc.rawCategory) : ""}
            {svc.ownerName ? ` · by ${svc.ownerName}` : ""}
            {inPackage.has(svc.id) && (
              <span className="ml-2 text-accent">In this package</span>
            )}
          </p>
          {svc.desc && (
            <p className="text-xs text-text-muted mt-1 leading-relaxed line-clamp-2">
              {svc.desc}
            </p>
          )}
        </div>
      </button>
    );
  };

  // After the email opens: say plainly what happened and what hasn't.
  if (isSent) {
    return (
      <DialogPanel
        label="Finish in your email"
        onEscape={onClose}
        className="fixed inset-0 z-60 bg-background flex flex-col items-center justify-center p-4 animate-in fade-in duration-300"
      >
        <div className="w-full max-w-md text-center">
          <div className="h-32 w-32 rounded-full bg-accent/10 flex items-center justify-center text-accent mb-8 mx-auto">
            <span className="material-symbols-outlined text-6xl">mail</span>
          </div>
          <h2 className="text-4xl font-display font-bold text-white mb-4">
            Finish in your email
          </h2>
          <p className="text-text-muted text-lg mb-6 leading-relaxed">
            Your request is written in an email to {CUSTOM_REQUEST_EMAIL}. Send
            it, and we&apos;ll pass it to the Event Foxer. Nothing has been
            booked or charged.
          </p>
          <a
            href={email.href}
            className="block text-sm text-accent underline mb-8"
          >
            Email didn&apos;t open? Open it again
          </a>
          <button
            onClick={onClose}
            className="btn-neon px-10 py-4 rounded-full bg-accent text-black font-bold text-lg hover:scale-105 transition-transform w-full"
          >
            Back to the event
          </button>
        </div>
      </DialogPanel>
    );
  }
  const sendButton = (className: string) => (
    <a href={email.href} onClick={() => setIsSent(true)} className={className}>
      Send request by email
      <span className="material-symbols-outlined text-[20px]">mail</span>
    </a>
  );

  return (
    <DialogPanel
      label="Custom experience builder"
      className="fixed inset-0 z-60 bg-canvas text-white flex flex-col animate-in slide-in-from-bottom-4 duration-300"
    >
      {/* Header */}
      <header className="h-16 border-b border-white/10 px-6 flex items-center justify-between bg-canvas/80 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <div className="h-8 w-8 rounded-lg bg-accent/10 flex items-center justify-center text-accent">
            <span className="material-symbols-outlined text-[20px]">
              design_services
            </span>
          </div>
          <div>
            <h2 className="font-display font-bold text-lg text-white">
              Design Custom Experience
            </h2>
            <p className="text-xs text-text-muted">
              Change the package&apos;s providers, services and gear, or ask for
              something new
            </p>
          </div>
        </div>
        <button
          onClick={onClose}
          aria-label="Close"
          className="h-10 w-10 rounded-full hover:bg-white/10 flex items-center justify-center transition-colors text-white/60 hover:text-white"
        >
          <span className="material-symbols-outlined">close</span>
        </button>
      </header>
      <div className="flex-1 flex overflow-hidden">
        {/* Left: what the event needs, and the categories */}
        <aside className="w-64 border-r border-white/5 bg-canvas flex flex-col p-4 gap-2 overflow-y-auto">
          <p className="text-[10px] font-bold text-text-muted uppercase tracking-wider px-3 mb-1">
            This event needs
          </p>
          {needs.length > 0 ? (
            <div className="flex flex-wrap gap-1.5 px-3 mb-3">
              {needs.map((n) => (
                <span
                  key={n}
                  className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-accent/10 text-accent border border-accent/30"
                >
                  {n}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-[11px] text-text-muted px-3 mb-3">
              Nothing set yet. Add what you&apos;d like, or leave it to the
              Event Foxer.
            </p>
          )}
          <p className="text-[10px] font-bold text-text-muted uppercase tracking-wider px-3 mb-1">
            Service Palette
          </p>
          {SERVICE_CATEGORIES.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.id)}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                activeCategory === cat.id
                  ? "bg-accent text-black font-bold"
                  : "text-text-muted hover:text-white hover:bg-white/5"
              }`}
            >
              <span className="material-symbols-outlined text-[20px]">
                {cat.icon}
              </span>
              <span className="flex-1 text-left">{cat.label}</span>
              {cat.id !== "providers" && tabHasPackageItem(cat.id) && (
                <span
                  className="h-1.5 w-1.5 rounded-full bg-current"
                  aria-label="Part of this package"
                />
              )}
            </button>
          ))}
        </aside>

        {/* Center: catalog */}
        <main
          className="flex-1 overflow-y-auto p-6 bg-canvas"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
        >
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="flex items-center justify-between gap-4">
              <div>
                <h3 className="font-display font-bold text-xl text-white">
                  {SERVICE_CATEGORIES.find((c) => c.id === activeCategory)
                    ?.label ?? "Select"}
                </h3>
                {activeCategory === "providers" && (
                  <p className="text-xs text-text-muted mt-1">
                    Choosing providers is optional. The package&apos;s own are
                    already chosen; the Event Foxer can pick the rest.
                  </p>
                )}
              </div>
              {activeCategory !== "providers" && (
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search services..."
                  aria-label="Search services"
                  className="bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs text-white placeholder-text-muted focus:outline-none focus:border-accent w-64"
                />
              )}
            </div>

            {activeCategory === "providers" ? (
              <div className="space-y-3">
                {providers.map((p) => {
                  const chosen = chosenProviderIds.has(p.id);
                  const open = expandedProvider === p.id;
                  return (
                    <div
                      key={p.id}
                      className={`rounded-2xl border transition-all ${
                        chosen
                          ? "bg-accent/10 border-accent"
                          : "bg-white/5 border-white/5"
                      }`}
                    >
                      <div className="p-4 flex items-center gap-4">
                        <div className="h-12 w-12 rounded-xl bg-white/10 flex items-center justify-center font-bold text-white shrink-0">
                          {p.name.charAt(0).toUpperCase()}
                        </div>
                        <div className="flex-1 min-w-0">
                          <h4 className="font-bold text-white text-sm">
                            {p.name}
                            {p.inPackage && (
                              <span className="ml-2 text-[10px] font-bold uppercase tracking-wider text-accent">
                                In this package
                              </span>
                            )}
                          </h4>
                          <p className="text-xs text-text-muted mt-0.5">
                            {[
                              ...new Set(
                                p.items
                                  .map((i) => i.rawCategory)
                                  .filter((c): c is string => !!c)
                                  .map(categoryLabel),
                              ),
                            ].join(" · ")}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setExpandedProvider(open ? null : p.id)
                          }
                          aria-expanded={open}
                          className="text-xs font-bold text-white/70 hover:text-white px-3 py-2 rounded-lg border border-white/10"
                        >
                          {open
                            ? "Hide services"
                            : `See services (${p.items.length})`}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleProvider(p.id)}
                          aria-pressed={chosen}
                          className={`text-xs font-bold px-3 py-2 rounded-lg ${
                            chosen
                              ? "bg-accent text-black"
                              : "bg-white/10 text-white hover:bg-white/20"
                          }`}
                        >
                          {chosen ? "Chosen" : "Choose"}
                        </button>
                      </div>
                      {open && (
                        <div className="px-4 pb-4 grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {p.items.map(itemCard)}
                        </div>
                      )}
                    </div>
                  );
                })}
                {providers.length === 0 && (
                  <p className="text-sm text-text-muted">
                    No providers are listed yet. Describe what you need in your
                    request.
                  </p>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                {filteredItems.map(itemCard)}
              </div>
            )}
          </div>
        </main>

        {/* Right sidebar: your request */}
        <aside
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`hidden md:flex w-80 border-l border-white/5 bg-canvas flex-col transition-all ${
            isDragOver ? "bg-accent/5 ring-2 ring-accent/40" : ""
          }`}
        >
          <div className="p-6 border-b border-white/5">
            <h3 className="font-display font-bold text-white text-lg">
              Your request
            </h3>
            <p className="text-xs text-text-muted">
              {template?.name ?? "This package"}
            </p>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-6">
            <div className="flex justify-between items-start">
              <p className="text-sm font-bold text-white">The package</p>
              <span className="text-sm font-bold text-white">
                <Money amount={venuePrice} />
              </span>
            </div>

            <div className="space-y-2">
              <p className="text-[10px] font-bold text-text-muted uppercase tracking-wider">
                Providers
              </p>
              {chosenProviders.length ? (
                chosenProviders.map((p) => (
                  <p key={p.id} className="text-xs text-gray-300">
                    {p.name}
                  </p>
                ))
              ) : (
                <p className="text-xs text-text-muted">
                  The Event Foxer chooses
                </p>
              )}
            </div>

            {extras.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-text-muted uppercase tracking-wider">
                  Added
                </p>
                {extras.map((svc) => (
                  <div
                    key={svc.id}
                    className="flex justify-between items-center text-xs"
                  >
                    <span className="text-gray-300 truncate max-w-[140px]">
                      {svc.name}
                    </span>
                    <span className="text-white font-bold">
                      {extraPrice(svc.id) ?? noPrice}
                    </span>
                  </div>
                ))}
              </div>
            )}

            {leftOut.length > 0 && (
              <div className="space-y-2">
                <p className="text-[10px] font-bold text-text-muted uppercase tracking-wider">
                  Leave out
                </p>
                {leftOut.map((svc) => (
                  <p key={svc.id} className="text-xs text-gray-300 truncate">
                    {svc.name}
                  </p>
                ))}
              </div>
            )}

            <div>
              <label
                htmlFor="custom-request-notes"
                className="text-[10px] font-bold text-text-muted uppercase tracking-wider"
              >
                Anything not on FoxPassport?
              </label>
              <textarea
                id="custom-request-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                rows={3}
                placeholder="Describe it here; it goes in your email."
                className="mt-2 w-full rounded-lg bg-white/5 border border-white/10 px-3 py-2 text-xs text-white placeholder:text-white/25 outline-none focus:border-accent/40"
              />
            </div>
          </div>

          <div className="p-6 bg-surface-highlight border-t border-white/5">
            <div className="flex justify-between items-end mb-1">
              <span className="text-sm text-text-muted">Estimate</span>
              <span className="text-3xl font-display font-bold text-accent">
                {estimateText}
              </span>
            </div>
            <p className="text-[10px] text-text-muted mb-4">
              The package plus what you added, fees included. A daily or hourly
              item counts once. The Event Foxer confirms the final price.
            </p>
            {sendButton(
              "w-full btn-neon py-4 rounded-xl bg-white text-black font-bold text-lg hover:bg-accent transition-colors flex items-center justify-center gap-2",
            )}
            <p className="text-[10px] text-center text-text-muted mt-3">
              Opens an email to {CUSTOM_REQUEST_EMAIL}. Nothing is booked or
              charged.
            </p>
          </div>
        </aside>
      </div>

      {/* Mobile submit bar — replaces the hidden right sidebar on small screens */}
      <div className="md:hidden flex items-center justify-between px-4 py-3 bg-surface border-t border-white/10 shrink-0">
        <div>
          <p className="text-[10px] text-white/40">Estimate</p>
          <span className="text-lg font-display font-bold text-accent">
            {estimateText}
          </span>
        </div>
        {sendButton(
          "px-5 py-2.5 rounded-xl bg-white text-black font-bold text-sm hover:bg-accent transition-colors flex items-center gap-2",
        )}
      </div>
    </DialogPanel>
  );
}
