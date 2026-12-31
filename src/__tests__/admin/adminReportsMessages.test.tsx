import { describe, it, expect, vi, afterEach } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";

const api = vi.hoisted(() => ({ get: vi.fn(), patch: vi.fn() }));
vi.mock("@/shared/lib/axios", () => ({ default: api }));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

import AdminReportsPanel, {
  type Report,
} from "@/features/admin/components/AdminReportsPanel";

/**
 * Reports on chat messages: the panel shows what the message said (kept by
 * the API when it was reported), who sent it and in which chat, and plays a
 * reported voice note, also once the message has been deleted.
 */

const messageReport = (over: Partial<Report> = {}): Report => ({
  id: "r1",
  targetType: "message",
  targetId: "m1",
  reason: "Harassment or bullying",
  details: null,
  createdAt: "2026-12-29T07:00:00Z",
  reporter: { name: "Ana", email: "ana@example.com" },
  target: {
    content: "Something nasty",
    attachmentUrls: [],
    voiceDurationMs: null,
    sentAt: "2026-12-29T06:55:00Z",
    sender: { id: "u2", name: "Ben" },
    conversation: {
      id: "c1",
      name: "Rooftop night",
      isGroup: true,
      kind: "event",
    },
    deleted: false,
  },
  status: "open",
  resolvedBy: null,
  resolvedAt: null,
  resolutionNote: null,
  ...over,
});

function renderPanel(rows: Report[]) {
  api.get.mockResolvedValue({
    data: {
      data: rows,
      pagination: { page: 1, total: rows.length, totalPages: 1 },
      counts: { post: 0, user: 0, venue: 0, message: rows.length, event: 0 },
    },
  });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AdminReportsPanel />
    </QueryClientProvider>,
  );
}

describe("AdminReportsPanel: chat messages", () => {
  afterEach(() => {
    cleanup();
    vi.clearAllMocks();
  });

  it("shows the message, its sender and its chat", async () => {
    renderPanel([messageReport()]);
    await screen.findByText("Something nasty");
    expect(screen.getByText("Chat message")).toBeTruthy();
    expect(screen.getByText("Ben")).toBeTruthy();
    expect(
      screen.getByText(/in Rooftop night \(Event group chat\)/),
    ).toBeTruthy();
    expect(screen.getByText("Moderate sender")).toBeTruthy();
  });

  it("plays a reported voice note and says when it was deleted", async () => {
    renderPanel([
      messageReport({
        target: {
          ...messageReport().target!,
          content: "",
          attachmentUrls: ["https://cdn.test/voice.m4a"],
          voiceDurationMs: 4200,
          deleted: true,
        },
      }),
    ]);
    await screen.findByText("Voice note 4s");
    const audio = screen.getByLabelText("Reported voice note");
    expect(audio.getAttribute("src")).toBe("https://cdn.test/voice.m4a");
    expect(screen.getByText(/Deleted from the chat since/)).toBeTruthy();
  });

  it("filters to chat messages, with their count", async () => {
    renderPanel([messageReport()]);
    await screen.findByText("Something nasty");
    fireEvent.click(screen.getByRole("button", { name: /Chat messages/ }));
    await waitFor(() =>
      expect(api.get).toHaveBeenLastCalledWith("/admin/reports", {
        params: { page: 1, limit: 50, targetType: "message" },
      }),
    );
  });
});
