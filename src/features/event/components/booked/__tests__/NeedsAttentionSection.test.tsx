import "@testing-library/jest-dom";
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import type { ConflictIssue, NeedsAttentionEvent } from "@/shared/types/eventEdit";

const h = vi.hoisted(() => ({ data: [] as NeedsAttentionEvent[] }));

vi.mock("@/features/event/hooks/useBookedEvent", () => ({
  useNeedsAttention: () => ({ data: h.data }),
}));

import { NeedsAttentionSection } from "../NeedsAttentionSection";

const issue = (over: Partial<ConflictIssue>): ConflictIssue => ({
  kind: "venue",
  transactionId: "tx",
  supplierName: "Mayor May",
  itemName: "Grand Hall",
  reason: "declined",
  cause: null,
  pendingProposalId: null,
  replaceBy: null,
  ...over,
});

const withIssues = (issues: ConflictIssue[]) => {
  h.data = [
    {
      eventId: "e1",
      eventName: "Garden wedding",
      startAt: "2099-01-01T10:00:00Z",
      issues,
    },
  ];
};

/** ADR 0010 alert; api#476 adds the Supplier's own reason. */
describe("NeedsAttentionSection", () => {
  it("says why the Supplier declined when it gave a reason", () => {
    withIssues([
      issue({ transactionId: "a", declineReason: "closed" }),
      issue({
        transactionId: "b",
        kind: "asset",
        supplierName: "Ana Audio",
        declineReason: "closed",
      }),
    ]);
    render(<NeedsAttentionSection />);
    expect(
      screen.getByText("Mayor May declined: closed that day. Pick a replacement."),
    ).toBeInTheDocument();
    expect(
      screen.getByText(
        "Ana Audio declined: not available that day. Pick a replacement.",
      ),
    ).toBeInTheDocument();
  });

  it("keeps the older wording when no reason was given", () => {
    withIssues([
      issue({ transactionId: "a", cause: "busy" }),
      issue({ transactionId: "b", supplierName: "Ana Audio" }),
    ]);
    render(<NeedsAttentionSection />);
    expect(
      screen.getByText(
        "Mayor May is busy with another booking and left. Pick a replacement.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Ana Audio declined. Pick a replacement."),
    ).toBeInTheDocument();
  });
});
