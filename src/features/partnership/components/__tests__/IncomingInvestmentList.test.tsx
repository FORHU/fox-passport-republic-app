import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { IncomingInvestmentList } from "../IncomingInvestmentList";
import * as hooks from "@/features/partnership/hooks/useIncomingInvestments";

vi.mock("@/features/partnership/hooks/useIncomingInvestments");

// api#537: a Mayor or Event Owner decides on investments aimed at what they
// own; a revenue share pays nothing until they accept it.
const base = {
  partnerId: "inv-1",
  type: "venue_equity",
  description: "A lot beside the venue for parking.",
  monetaryValue: 50000,
  status: "active",
  mediaUrls: [],
  createdAt: "2026-12-01T00:00:00.000Z",
  partner: { id: "inv-1", name: "Investor Domingo" },
  targetVenue: { id: "v1", name: "Quarry Arena", city: "Tarlac" },
};

describe("IncomingInvestmentList", () => {
  const accept = vi.fn();
  const decline = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (hooks.useAcceptInvestment as any).mockReturnValue({
      mutate: accept,
      isPending: false,
    });
    (hooks.useDeclineInvestment as any).mockReturnValue({
      mutate: decline,
      isPending: false,
    });
  });

  it("lets the owner accept or decline a pending revenue share", () => {
    (hooks.useIncomingInvestments as any).mockReturnValue({
      isLoading: false,
      data: [
        {
          ...base,
          id: "i1",
          title: "Parking lot",
          revenueSharePercent: 20,
          ownerAcceptance: "pending",
        },
      ],
    });
    render(<IncomingInvestmentList />);

    expect(screen.getByText("Waiting for you")).toBeInTheDocument();
    expect(screen.getByText("20%")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(accept).toHaveBeenCalledWith("i1");
    fireEvent.click(screen.getByRole("button", { name: "Decline" }));
    expect(decline).toHaveBeenCalledWith("i1");
  });

  it("offers nothing to do once accepted", () => {
    (hooks.useIncomingInvestments as any).mockReturnValue({
      isLoading: false,
      data: [
        {
          ...base,
          id: "i2",
          title: "Stage upgrade",
          revenueSharePercent: 15,
          ownerAcceptance: "accepted",
        },
      ],
    });
    render(<IncomingInvestmentList />);

    expect(screen.getByText("Accepted")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Decline" })).toBeNull();
  });

  it("says so when nothing is aimed at the owner", () => {
    (hooks.useIncomingInvestments as any).mockReturnValue({
      isLoading: false,
      data: [],
    });
    render(<IncomingInvestmentList />);
    expect(
      screen.getByText("No investments are aimed at your venues or events."),
    ).toBeInTheDocument();
  });
});
