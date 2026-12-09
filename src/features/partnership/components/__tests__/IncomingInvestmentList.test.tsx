import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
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
  const withdraw = vi.fn();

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
    (hooks.useWithdrawInvestment as any).mockReturnValue({
      mutate: withdraw,
      isPending: false,
    });
  });

  const listOne = (extra: Record<string, unknown>) =>
    (hooks.useIncomingInvestments as any).mockReturnValue({
      isLoading: false,
      data: [
        {
          ...base,
          id: "i2",
          title: "Stage upgrade",
          revenueSharePercent: 15,
          ownerAcceptance: "accepted",
          ...extra,
        },
      ],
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

  it("offers only Withdraw once accepted (api#630)", () => {
    listOne({});
    render(<IncomingInvestmentList />);

    expect(screen.getByText("Accepted")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Accept" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Decline" })).toBeNull();
    expect(
      screen.getByRole("button", { name: "Withdraw" }),
    ).toBeInTheDocument();
  });

  it("withdraws only after the owner confirms", async () => {
    listOne({});
    render(<IncomingInvestmentList />);

    fireEvent.click(screen.getByRole("button", { name: "Withdraw" }));
    expect(
      await screen.findByText("Withdraw this revenue share?"),
    ).toBeInTheDocument();
    expect(withdraw).not.toHaveBeenCalled();

    const buttons = screen.getAllByRole("button", { name: "Withdraw" });
    fireEvent.click(buttons[buttons.length - 1]);
    await waitFor(() => expect(withdraw).toHaveBeenCalledWith("i2"));
  });

  it("does nothing when the owner cancels", async () => {
    listOne({});
    render(<IncomingInvestmentList />);

    fireEvent.click(screen.getByRole("button", { name: "Withdraw" }));
    fireEvent.click(await screen.findByRole("button", { name: "Cancel" }));
    await waitFor(() =>
      expect(screen.queryByText("Withdraw this revenue share?")).toBeNull(),
    );
    expect(withdraw).not.toHaveBeenCalled();
  });

  it("shows the end date and offers nothing more once withdrawn", () => {
    listOne({
      withdrawnAt: "2026-12-09T06:00:00.000Z",
      shareEndsAt: "2027-01-08T06:00:00.000Z",
    });
    render(<IncomingInvestmentList />);

    expect(screen.getByText(/ends on January 8, 2027/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Withdraw" })).toBeNull();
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
