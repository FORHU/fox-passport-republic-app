import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { createElement } from "react";
import { AdminSubmissionsTable } from "@/features/admin/components/AdminSubmissionsTable";

/**
 * app#565: document links are signed for 5 minutes. A review left open longer
 * must still open its documents, without a page reload and without losing the
 * open review, by fetching the list again for fresh links.
 */

vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const http = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: http }));

const cvAt = (url: string) => ({
  id: "cv-1",
  url,
  name: "cv.pdf",
  type: "application/pdf",
});

const listWith = (url: string) => ({
  data: {
    data: [
      {
        id: "req-1",
        roleType: "providerFoxer",
        status: "pending",
        createdAt: "2026-11-26T00:00:00.000Z",
        user: { id: "u1", name: "Rosa Reyes", email: "rosa@example.test" },
        providerFoxerApplication: {
          experience: 40,
          claimedExperience: 40,
          portfolioFile: cvAt(url),
        },
      },
    ],
  },
});

const FIRST = "https://files.test/cv.pdf?sig=first";
const FRESH = "https://files.test/cv.pdf?sig=fresh";

let now = Date.parse("2026-12-14T08:00:00Z");
const tab = { opener: {} as unknown, location: { href: "" }, close: vi.fn() };

const openReviewAndCv = async () => {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    createElement(
      QueryClientProvider,
      { client },
      createElement(AdminSubmissionsTable),
    ),
  );
  fireEvent.click(await screen.findByText("Rosa Reyes"));
  fireEvent.click(screen.getByRole("button", { name: /Open CV/ }));
};

beforeEach(() => {
  now = Date.parse("2026-12-14T08:00:00Z");
  vi.spyOn(Date, "now").mockImplementation(() => now);
  http.get.mockReset();
  http.get
    .mockResolvedValueOnce(listWith(FIRST))
    .mockResolvedValue(listWith(FRESH));
  tab.opener = {};
  tab.location.href = "";
  tab.close.mockReset();
  vi.spyOn(window, "open").mockImplementation(() => tab as unknown as Window);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("document links in an open review", () => {
  it("opens a fresh link directly, without fetching again", async () => {
    await openReviewAndCv();
    fireEvent.click(screen.getByTitle("Open in new tab"));

    expect(window.open).toHaveBeenCalledWith(
      FIRST,
      "_blank",
      "noopener,noreferrer",
    );
    expect(http.get).toHaveBeenCalledTimes(1);
  });

  it("refreshes an expired link before opening it, keeping the review open", async () => {
    await openReviewAndCv();
    now += 6 * 60_000; // the 5-minute link has expired

    fireEvent.click(screen.getByTitle("Open in new tab"));

    // The tab opens with the click, then gets the new link.
    expect(window.open).toHaveBeenCalledWith("", "_blank");
    await waitFor(() => expect(tab.location.href).toBe(FRESH));
    expect(tab.opener).toBeNull();
    expect(http.get).toHaveBeenCalledTimes(2);
    expect(http.get).toHaveBeenLastCalledWith("/role-requests/list");

    // Same review and preview still open, now showing the fresh link.
    expect(screen.getByText("CV (claims 40+ years)")).toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByTitle("Open in new tab")).toHaveAttribute(
        "href",
        FRESH,
      ),
    );
  });

  it("refreshes when an old review's document is previewed", async () => {
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      createElement(
        QueryClientProvider,
        { client },
        createElement(AdminSubmissionsTable),
      ),
    );
    fireEvent.click(await screen.findByText("Rosa Reyes"));
    now += 6 * 60_000;

    fireEvent.click(screen.getByRole("button", { name: /Open CV/ }));

    await waitFor(() =>
      expect(screen.getByTitle("Open in new tab")).toHaveAttribute(
        "href",
        FRESH,
      ),
    );
  });
});
