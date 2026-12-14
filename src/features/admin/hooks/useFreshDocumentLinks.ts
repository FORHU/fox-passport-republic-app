import { useCallback } from "react";
import { toast } from "sonner";

/**
 * Admins see identity documents through signed links the API hands out with
 * each list; they work for 5 minutes (api#737). A review can stay open longer,
 * so before a document is opened the list is fetched again if its links are
 * older than this. Fetching the list is the same authorized, audited request
 * as opening the page (app#565).
 */
export const DOCUMENT_LINK_REFRESH_MS = 4 * 60_000;

export type SignedFile = { id: string; url: string };

/** Finds the file with this id anywhere in a list response. */
export function findFileById(
  root: unknown,
  id: string,
): SignedFile | undefined {
  const seen = new Set<unknown>();
  const visit = (node: unknown): SignedFile | undefined => {
    if (!node || typeof node !== "object" || seen.has(node)) return undefined;
    seen.add(node);
    const record = node as Record<string, unknown>;
    if (record.id === id && typeof record.url === "string")
      return record as SignedFile;
    for (const value of Object.values(record)) {
      const found = visit(value);
      if (found) return found;
    }
    return undefined;
  };
  return visit(root);
}

export function useFreshDocumentLinks<T>({
  dataUpdatedAt,
  refetch,
}: {
  dataUpdatedAt: number;
  refetch: () => Promise<{ data?: T }>;
}) {
  const isStale = useCallback(
    (now = Date.now()) => now - dataUpdatedAt > DOCUMENT_LINK_REFRESH_MS,
    [dataUpdatedAt],
  );

  const refresh = useCallback(async () => (await refetch()).data, [refetch]);

  const refreshIfStale = useCallback(() => {
    if (isStale()) void refresh();
  }, [isStale, refresh]);

  /**
   * Opens a document in a new tab with a link that still works. The tab is
   * opened before waiting for the refresh, so the browser treats it as part of
   * the click and doesn't block it.
   */
  const openInNewTab = useCallback(
    async (fileId: string, currentUrl: string) => {
      if (!isStale()) {
        window.open(currentUrl, "_blank", "noopener,noreferrer");
        return;
      }
      const tab = window.open("", "_blank");
      if (tab) tab.opener = null;
      const fresh = findFileById(await refresh(), fileId)?.url;
      if (!fresh) {
        tab?.close();
        toast.error("This document can't be opened right now.");
        return;
      }
      if (tab) tab.location.href = fresh;
      else window.open(fresh, "_blank", "noopener,noreferrer");
    },
    [isStale, refresh],
  );

  return { isStale, refresh, refreshIfStale, openInNewTab };
}
