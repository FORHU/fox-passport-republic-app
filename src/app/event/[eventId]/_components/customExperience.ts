import type { EventTemplateDetail } from "@/features/event/api/event-templates";
import type { LiveService } from "@/features/venue/hooks/useExperienceBuilderData";
import { categoryLabel } from "@/shared/lib/categoryLabel";

/** Where a custom request goes until the app takes them itself (app#467). */
export const CUSTOM_REQUEST_EMAIL = "support@foxpassport.com";

/** A provider and what they offer, from their own listings. */
export interface CustomProvider {
  id: string;
  name: string;
  items: LiveService[];
  /** Supplies something already in this package. */
  inPackage: boolean;
}

/** The service and gear ids the package already includes. */
export function packageItemIds(
  template: EventTemplateDetail | null | undefined,
): Set<string> {
  return new Set(
    [
      ...(template?.templateServices ?? []).map((s) => s.service?.id),
      ...(template?.templateAssets ?? []).map((a) => a.asset?.id),
    ].filter((id): id is string => !!id),
  );
}

/** Who supplies the package's services and gear. */
function packageProviderIds(
  template: EventTemplateDetail | null | undefined,
): Set<string> {
  return new Set(
    [
      ...(template?.templateServices ?? []).map((s) => s.service?.ownerId),
      ...(template?.templateAssets ?? []).map((a) => a.asset?.ownerId),
    ].filter((id): id is string => !!id),
  );
}

/**
 * The kinds of provider the event needs, from what the package includes
 * ("Catering", "Sound system"): the palette shows them first.
 */
export function packageNeeds(
  template: EventTemplateDetail | null | undefined,
): string[] {
  const kinds = [
    ...(template?.templateServices ?? []).map((s) => s.service?.category),
    ...(template?.templateAssets ?? []).map((a) => a.asset?.category),
  ].filter((c): c is string => !!c);
  return [...new Set(kinds.map(categoryLabel))];
}

/**
 * Providers with at least one listing, each with what they offer; the
 * package's own providers first.
 */
export function providersFrom(
  items: LiveService[],
  template: EventTemplateDetail | null | undefined,
): CustomProvider[] {
  const inPackage = packageProviderIds(template);
  const byOwner = new Map<string, CustomProvider>();
  for (const item of items) {
    if (!item.ownerId) continue;
    const p = byOwner.get(item.ownerId) ?? {
      id: item.ownerId,
      name: item.ownerName || "Provider",
      items: [],
      inPackage: inPackage.has(item.ownerId),
    };
    p.items.push(item);
    byOwner.set(item.ownerId, p);
  }
  return [...byOwner.values()].sort(
    (a, b) =>
      Number(b.inPackage) - Number(a.inPackage) || a.name.localeCompare(b.name),
  );
}

/**
 * The request as an email to FoxPassport (app#467): Citizens may choose
 * providers but don't have to, and can ask for anything that isn't on the
 * app in their own words. Nothing is sent by the page itself.
 */
export function customRequestEmail({
  template,
  items,
  selectedIds,
  chosenProviders,
  notes,
}: {
  template: EventTemplateDetail | null | undefined;
  /** Every listing on offer, to name what's chosen. */
  items: LiveService[];
  selectedIds: Set<string>;
  chosenProviders: CustomProvider[];
  notes: string;
}): { href: string; subject: string; body: string } {
  const inPackage = packageItemIds(template);
  const name = template?.name ?? "a package";
  const line = (i: LiveService) =>
    `- ${i.name}${i.ownerName ? ` (by ${i.ownerName})` : ""}`;
  const added = items.filter(
    (i) => selectedIds.has(i.id) && !inPackage.has(i.id),
  );
  const removed = items.filter(
    (i) => inPackage.has(i.id) && !selectedIds.has(i.id),
  );
  const list = (title: string, lines: string[]) => [title, ...lines].join("\n");
  const sections = [
    `Package: ${name}${template?.id ? ` (${template.id})` : ""}`,
    chosenProviders.length
      ? list(
          "Providers I'd like:",
          chosenProviders.map((p) => `- ${p.name}`),
        )
      : "Providers: the Event Foxer can choose.",
    added.length ? list("Add:", added.map(line)) : "",
    removed.length ? list("Leave out:", removed.map(line)) : "",
    notes.trim() ? list("Anything else:", [notes.trim()]) : "",
  ].filter(Boolean);
  const subject = `Custom experience request: ${name}`;
  const body = sections.join("\n\n");
  const href = `mailto:${CUSTOM_REQUEST_EMAIL}?subject=${encodeURIComponent(
    subject,
  )}&body=${encodeURIComponent(body)}`;
  return { href, subject, body };
}
