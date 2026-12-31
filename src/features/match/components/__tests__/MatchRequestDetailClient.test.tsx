import { describe, it, expect, vi, beforeEach } from "vitest";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type {
  MatchQuote,
  MatchRequestDetail,
} from "@/features/match/types/matchRequest";
import MatchRequestDetailClient from "../MatchRequestDetailClient";

/**
 * app#445: the request page shows each person only the steps they may take,
 * and pays through the existing checkout.
 */

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("@/shared/auth/RequireAuth", () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock("@/shared/components/layout/LandingHeader", () => ({
  default: () => null,
}));
vi.mock("sonner", () => ({ toast: { success: vi.fn(), error: vi.fn() } }));

const viewer = vi.hoisted(() => ({ id: "c" }));
vi.mock("@/shared/auth/useAuthStore", () => ({
  useAuthStore: (sel: (s: { user: { id: string } }) => unknown) =>
    sel({ user: viewer }),
}));

const checkout = vi.hoisted(() => ({
  setConfig: vi.fn(),
  setDraftIds: vi.fn(),
}));
vi.mock("@/shared/store/useCheckoutStore", () => ({
  useCheckoutStore: { getState: () => checkout },
}));

const mutation = () => ({ mutateAsync: vi.fn(), isPending: false });
const actions = vi.hoisted(
  () => ({}) as Record<string, ReturnType<typeof mutation>>,
);
const current = vi.hoisted(() => ({ data: undefined as unknown }));
vi.mock("@/features/match/hooks/useMatchRequests", () => ({
  useMatchRequest: () => ({
    data: current.data,
    isLoading: false,
    isError: false,
    error: null,
  }),
  useMatchRequestActions: () => actions,
  useQuotableListings: () => ({ data: [], isLoading: false, isError: false }),
}));

const quote: MatchQuote = {
  id: "q1",
  status: "sent",
  expiresAt: "2026-12-10T00:00:00.000Z",
  note: null,
  declineReason: null,
  respondedAt: null,
  itemsTotal: "1000.00",
  platformFeeAmount: "50.00",
  processingFeeAmount: "30.00",
  totalAmount: "1080.00",
  createdAt: "2026-12-04T00:00:00.000Z",
  lines: [
    {
      id: "l1",
      kind: "service",
      serviceId: "s1",
      assetId: null,
      venueId: null,
      quantity: 1,
      agreedPrice: "1000.00",
      service: { id: "s1", name: "Lights" },
      asset: null,
      venue: null,
    },
  ],
};

const request = (
  over: Partial<MatchRequestDetail> = {},
): MatchRequestDetail => ({
  id: "mr1",
  clientId: "c",
  foxerId: "f",
  kind: "own_idea",
  templateId: null,
  venueId: null,
  placeId: "p1",
  startAt: "2026-12-20T00:00:00.000Z",
  endAt: "2026-12-20T15:59:59.000Z",
  guestCount: 20,
  note: null,
  state: "quoted",
  mayorId: null,
  mayorDeadline: null,
  declineReason: null,
  eventId: null,
  bookingId: null,
  createdAt: "2026-12-04T00:00:00.000Z",
  updatedAt: "2026-12-04T00:00:00.000Z",
  client: { id: "c", name: "Ana" },
  foxer: { id: "f", name: "Host Reyes" },
  mayor: null,
  template: null,
  venue: null,
  place: { id: "p1", name: "Home", city: "Davao" },
  booking: null,
  history: [],
  quotes: [quote],
  ...over,
});

beforeEach(() => {
  vi.clearAllMocks();
  for (const k of [
    "mayorRespond",
    "foxerRespond",
    "cancel",
    "sendQuote",
    "acceptQuote",
    "declineQuote",
    "pay",
  ]) {
    actions[k] = mutation();
  }
  viewer.id = "c";
});

describe("the request page", () => {
  it("shows a line's price once for all of it, and no fee of zero", () => {
    const line = { ...quote.lines[0], quantity: 2, agreedPrice: "1000.00" };
    current.data = request({
      quotes: [
        {
          ...quote,
          lines: [line],
          platformFeeAmount: "110.00",
          processingFeeAmount: "0.00",
          totalAmount: "1110.00",
        },
      ],
    });
    render(<MatchRequestDetailClient id="mr1" />);
    expect(screen.getByText("₱1,000.00")).toBeInTheDocument();
    expect(screen.queryByText("₱2,000.00")).toBeNull();
    expect(screen.queryByText("Processing fee")).toBeNull();
  });

  it("lets the Citizen accept an open quotation", async () => {
    current.data = request();
    render(<MatchRequestDetailClient id="mr1" />);
    expect(screen.getByText("Lights")).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole("button", { name: "Accept quotation" }),
    );
    expect(actions.acceptQuote.mutateAsync).toHaveBeenCalled();
  });

  it("lets the Citizen decline with a reason", async () => {
    current.data = request();
    render(<MatchRequestDetailClient id="mr1" />);
    await userEvent.click(
      screen.getByRole("button", { name: "Decline quotation" }),
    );
    await userEvent.type(screen.getByRole("textbox"), "Too much");
    await userEvent.click(
      screen.getByRole("button", { name: "Decline quotation" }),
    );
    expect(actions.declineQuote.mutateAsync).toHaveBeenCalledWith("Too much");
  });

  it("shows the Event Foxer no quotation answer and no payment", () => {
    viewer.id = "f";
    current.data = request();
    render(<MatchRequestDetailClient id="mr1" />);
    expect(
      screen.queryByRole("button", { name: "Accept quotation" }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "Pay to book" }),
    ).not.toBeInTheDocument();
  });

  it("asks the Event Foxer to accept a new request", async () => {
    viewer.id = "f";
    current.data = request({ state: "awaiting_foxer", quotes: [] });
    render(<MatchRequestDetailClient id="mr1" />);
    await userEvent.click(screen.getByRole("button", { name: "Accept" }));
    expect(actions.foxerRespond.mutateAsync).toHaveBeenCalledWith({
      accept: true,
    });
  });

  it("pays through checkout when something is due", async () => {
    current.data = request({ state: "accepted", quotes: [] });
    actions.pay.mutateAsync.mockResolvedValue({
      matchRequestId: "mr1",
      eventId: "e1",
      bookingId: "b1",
      total: 1080,
      clientSecret: "cs_1",
    });
    render(<MatchRequestDetailClient id="mr1" />);
    await userEvent.click(screen.getByRole("button", { name: "Pay to book" }));
    expect(checkout.setDraftIds).toHaveBeenCalledWith("e1", "b1");
    expect(push).toHaveBeenCalledWith("/checkout");
  });

  it("doesn't open checkout when nothing is due", async () => {
    current.data = request({ state: "accepted", quotes: [] });
    actions.pay.mutateAsync.mockResolvedValue({
      matchRequestId: "mr1",
      eventId: "e1",
      bookingId: "b1",
      total: 0,
      clientSecret: null,
    });
    render(<MatchRequestDetailClient id="mr1" />);
    await userEvent.click(screen.getByRole("button", { name: "Pay to book" }));
    expect(push).not.toHaveBeenCalled();
  });

  it("hides cancel once payment has started", () => {
    current.data = request({ state: "accepted", quotes: [], bookingId: "b1" });
    render(<MatchRequestDetailClient id="mr1" />);
    expect(
      screen.queryByRole("button", { name: "Cancel request" }),
    ).not.toBeInTheDocument();
    expect(screen.getByText("View the booking")).toBeInTheDocument();
  });
});
