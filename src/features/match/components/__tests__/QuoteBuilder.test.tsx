import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QuoteBuilder } from "../QuoteBuilder";

/**
 * app#445: a quotation for a venue request can be just the venue (the API adds
 * its line); without a venue it needs one of the Foxer's services or gear.
 */

const listings = vi.hoisted(() => ({ data: [] as unknown[] }));
vi.mock("@/features/match/hooks/useMatchRequests", () => ({
  useQuotableListings: () => ({
    data: listings.data,
    isLoading: false,
    isError: false,
  }),
}));

describe("QuoteBuilder", () => {
  it("sends a venue-only quotation when the Foxer has nothing else", async () => {
    listings.data = [];
    const onSend = vi.fn();
    render(
      <QuoteBuilder
        foxerId="f"
        venueName="Sky Hall"
        sending={false}
        onSend={onSend}
      />,
    );
    await userEvent.click(
      screen.getByRole("button", { name: "Send quotation" }),
    );
    expect(onSend).toHaveBeenCalledWith([], undefined);
  });

  it("explains an own idea can't be quoted without services or gear", () => {
    listings.data = [];
    render(<QuoteBuilder foxerId="f" sending={false} onSend={vi.fn()} />);
    expect(
      screen.getByText(/no services or gear available/),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Send quotation" }),
    ).not.toBeInTheDocument();
  });

  it("sends the chosen items with their prices", async () => {
    listings.data = [
      {
        kind: "service",
        id: "s1",
        name: "Lights",
        price: 500,
        currency: "PHP",
        status: "available",
      },
    ];
    const onSend = vi.fn();
    render(<QuoteBuilder foxerId="f" sending={false} onSend={onSend} />);
    const send = screen.getByRole("button", { name: "Send quotation" });
    expect(send).toBeDisabled();
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.click(send);
    expect(onSend).toHaveBeenCalledWith(
      [{ kind: "service", listingId: "s1", price: 500 }],
      undefined,
    );
  });

  it("won't send an item whose price was cleared", async () => {
    listings.data = [
      {
        kind: "asset",
        id: "a1",
        name: "Speakers",
        price: 300,
        currency: "PHP",
        status: "available",
      },
    ];
    render(<QuoteBuilder foxerId="f" sending={false} onSend={vi.fn()} />);
    await userEvent.click(screen.getByRole("checkbox"));
    await userEvent.clear(screen.getByLabelText("Price of Speakers"));
    expect(
      screen.getByRole("button", { name: "Send quotation" }),
    ).toBeDisabled();
  });
});
