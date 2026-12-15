import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { renderHook, waitFor } from "@testing-library/react";
import {
  DOCUMENT_LINK_REFRESH_MS,
  findFileById,
  useFreshDocumentLinks,
} from "@/features/admin/hooks/useFreshDocumentLinks";

/** app#565: refreshing signed document links that have expired. */

const toast = vi.hoisted(() => ({ error: vi.fn() }));
vi.mock("sonner", () => ({ toast }));

const fetchedAt = Date.parse("2026-12-14T08:00:00Z");
const tab = { opener: {} as unknown, location: { href: "" }, close: vi.fn() };

beforeEach(() => {
  tab.opener = {};
  tab.location.href = "";
  tab.close.mockReset();
  toast.error.mockReset();
  vi.spyOn(window, "open").mockImplementation(() => tab as unknown as Window);
});
afterEach(() => vi.restoreAllMocks());

const items = (url: string) => [
  { id: "iv-1", idFile: { id: "f-1", url }, selfieFile: null },
];

describe("findFileById", () => {
  it("finds a file nested anywhere in a list", () => {
    expect(findFileById(items("https://x/1"), "f-1")?.url).toBe("https://x/1");
    expect(findFileById(items("https://x/1"), "missing")).toBeUndefined();
  });
});

describe("useFreshDocumentLinks", () => {
  it("treats links as stale only after the refresh window", () => {
    const { result } = renderHook(() =>
      useFreshDocumentLinks({ dataUpdatedAt: fetchedAt, refetch: vi.fn() }),
    );
    expect(result.current.isStale(fetchedAt + DOCUMENT_LINK_REFRESH_MS)).toBe(
      false,
    );
    expect(
      result.current.isStale(fetchedAt + DOCUMENT_LINK_REFRESH_MS + 1),
    ).toBe(true);
  });

  it("closes the tab and says so when the document is gone after a refresh", async () => {
    vi.spyOn(Date, "now").mockReturnValue(fetchedAt + 6 * 60_000);
    const refetch = vi.fn().mockResolvedValue({ data: [] });
    const { result } = renderHook(() =>
      useFreshDocumentLinks({ dataUpdatedAt: fetchedAt, refetch }),
    );

    await result.current.openInNewTab("f-1", "https://x/expired");

    await waitFor(() => expect(tab.close).toHaveBeenCalled());
    expect(toast.error).toHaveBeenCalledWith(
      "This document can't be opened right now.",
    );
    expect(tab.location.href).toBe("");
  });

  it("refreshIfStale fetches again only when the links are old", () => {
    const refetch = vi.fn().mockResolvedValue({ data: [] });
    const spy = vi.spyOn(Date, "now").mockReturnValue(fetchedAt + 60_000);
    const { result, rerender } = renderHook(() =>
      useFreshDocumentLinks({ dataUpdatedAt: fetchedAt, refetch }),
    );
    result.current.refreshIfStale();
    expect(refetch).not.toHaveBeenCalled();

    spy.mockReturnValue(fetchedAt + 6 * 60_000);
    rerender();
    result.current.refreshIfStale();
    expect(refetch).toHaveBeenCalledTimes(1);
  });
});
