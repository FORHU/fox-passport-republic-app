import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { EventPaymentPanel } from "../EventPaymentPanel";
import * as eventHooks from "@/features/event/hooks/useEventCheckout";

vi.mock("@/features/event/hooks/useEventCheckout");
vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: vi.fn() }),
}));

describe("EventPaymentPanel", () => {
  const mockCheckout = vi.fn();
  const mockCancelEvent = vi.fn();

  beforeEach(() => {
    vi.clearAllMocks();
    (eventHooks.useEventPaymentSummary as any).mockReturnValue({
      data: {
        eventId: "event-123",
        items: [],
        subtotalAmount: 5000,
        discountAmount: 0,
        platformFeeAmount: 500,
        grossAmount: 5500,
        currency: "PHP",
      },
      isLoading: false,
      error: null,
    });

    (eventHooks.useEventCheckoutMutation as any).mockReturnValue({
      mutate: mockCheckout,
      isPending: false,
      error: null,
    });

    (eventHooks.useCancelEventMutation as any).mockReturnValue({
      mutate: mockCancelEvent,
      isPending: false,
    });
  });

  it("loads and displays payment summary", () => {
    render(<EventPaymentPanel eventId="event-123" />);

    expect(screen.getByText("₱5,000.00")).toBeDefined();
    expect(screen.getByText("₱500.00")).toBeDefined();
    expect(screen.getByText("₱5,500.00")).toBeDefined();
  });

  it("shows items that add up to the total when each has its full price", () => {
    (eventHooks.useEventPaymentSummary as any).mockReturnValue({
      data: {
        eventId: "event-123",
        items: [
          {
            type: "venue",
            name: "Hall",
            providerName: "Ana",
            amount: 1000,
            lineTotal: 1180,
            discountAmount: 0,
          },
          {
            type: "asset",
            name: "Speaker",
            providerName: "Ben",
            amount: 500,
            lineTotal: 590,
            discountAmount: 0,
          },
        ],
        subtotalAmount: 1500,
        commissionAmount: 150,
        discountAmount: 0,
        platformFeeAmount: 75,
        processingFeeAmount: 45,
        grossAmount: 1770,
        currency: "PHP",
      },
      isLoading: false,
      error: null,
    });
    render(<EventPaymentPanel eventId="event-123" />);
    for (const shown of ["₱1,180.00", "₱590.00", "₱1,770.00"]) {
      expect(screen.getByText(shown)).toBeDefined();
    }
    expect(screen.queryByText("Subtotal")).toBeNull();
    expect(screen.queryByText("Platform Fee")).toBeNull();
  });

  it("Pay Now triggers checkout mutation", () => {
    render(<EventPaymentPanel eventId="event-123" />);
    const button = screen.getByText("Pay Now");
    fireEvent.click(button);
    expect(mockCheckout).toHaveBeenCalledWith({ eventId: "event-123" });
  });

  it("asks for no voucher code, which the API would refuse", () => {
    render(<EventPaymentPanel eventId="event-123" />);
    expect(screen.queryByRole("textbox")).toBeNull();
    expect(screen.queryByText("Apply")).toBeNull();
    expect(
      screen.getByText(/Vouchers can't be used on events yet/),
    ).toBeDefined();
  });

  it("disables button while loading", () => {
    (eventHooks.useEventCheckoutMutation as any).mockReturnValue({
      mutate: mockCheckout,
      isPending: true,
      error: null,
    });

    render(<EventPaymentPanel eventId="event-123" />);
    const button = screen.getByRole("button", {
      name: /Redirecting to secure checkout/i,
    });
    expect(button.hasAttribute("disabled")).toBe(true);
  });

  it("displays existing error behavior correctly", () => {
    (eventHooks.useEventCheckoutMutation as any).mockReturnValue({
      mutate: mockCheckout,
      isPending: false,
      error: { response: { data: { message: "Already paid" } } },
    });

    render(<EventPaymentPanel eventId="event-123" />);
    expect(screen.getByText("Already paid")).toBeDefined();

    const button = screen.getByText("Pay Now");
    expect(button.hasAttribute("disabled")).toBe(false);
  });
});
