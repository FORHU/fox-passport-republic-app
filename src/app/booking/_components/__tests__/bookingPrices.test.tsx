import "@testing-library/jest-dom";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";

/**
 * The booking pages show the API's price and nothing of their own (app#615).
 * Every quote here has a total no page could have worked out from the
 * listing, so a page doing its own sums would fail.
 */

const h = vi.hoisted(() => ({
  push: vi.fn(),
  toastError: vi.fn(),
  api: {
    previewAssetBookingPrice: vi.fn(),
    previewServiceBookingPrice: vi.fn(),
    previewVenueBookingPrice: vi.fn(),
    previewPackagePrice: vi.fn(),
    bookAsset: vi.fn(),
    bookService: vi.fn(),
    bookVenueDraft: vi.fn(),
    bookFromTemplate: vi.fn(),
    getPublicTemplate: vi.fn(),
    saveBookingVisibility: vi.fn(),
  },
  listing: {} as Record<string, unknown>,
}));

vi.mock("next/navigation", () => ({
  useRouter: () => ({ push: h.push }),
  useSearchParams: () => new URLSearchParams("templateId=t1"),
}));
vi.mock("sonner", () => ({ toast: { error: h.toastError, success: vi.fn() } }));
vi.mock("@/features/booking/api/bookings", () => h.api);
vi.mock("@/shared/auth/useAuthStore", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/shared/auth/useAuthStore")>()),
  useAuthStore: () => ({
    user: { id: "u1", isEmailVerified: true },
    isAuthenticated: true,
    openLogin: vi.fn(),
  }),
}));
vi.mock("@/shared/providers/CurrencyProvider", () => ({
  useOptionalCurrency: () => null,
  useCurrency: () => ({
    currency: "PHP",
    format: (n: number) => `₱${n.toFixed(2)}`,
  }),
}));
function listing() {
  return { data: h.listing, isPending: false, isError: false };
}
vi.mock("@/features/asset/hooks/useAsset", () => ({ useAsset: listing }));
vi.mock("@/features/service/hooks/useService", () => ({ useService: listing }));
vi.mock("@/features/venue/hooks/useVenue", () => ({
  useVenue: listing,
  useVenueUnavailableDates: () => ({ data: { dates: [] }, isLoading: false }),
}));
vi.mock("@/features/booking/hooks/useAvailability", () => {
  const none = () => ({ data: undefined, isLoading: false, refetch: vi.fn() });
  return {
    useAssetAvailability: none,
    useServiceAvailability: none,
    useTemplateAvailability: none,
  };
});
vi.mock("@/shared/hooks/useScheduleConflicts", () => ({
  useScheduleConflicts: () => [],
}));
vi.mock("@/shared/components/ui/ScheduleConflictWarning", () => ({
  ScheduleConflictWarning: () => null,
}));
vi.mock("@/shared/components/layout/LandingHeader", () => ({
  default: () => null,
}));
vi.mock("@/features/booking/components/AvailabilityCalendar", () => ({
  default: (p: {
    mode: string;
    onChange?: (d: string[]) => void;
    onStartChange?: (d: string) => void;
    onEndChange?: (d: string) => void;
  }) =>
    p.mode === "multi" ? (
      <>
        <button onClick={() => p.onChange!(["2027-01-10"])}>one day</button>
        <button onClick={() => p.onChange!(["2027-01-13", "2027-01-10"])}>
          two days
        </button>
        <button onClick={() => p.onChange!(["2027-01-11", "2027-01-10"])}>
          days in a row
        </button>
      </>
    ) : (
      <button
        onClick={() => {
          p.onStartChange!("2027-01-10");
          p.onEndChange!("2027-01-11");
        }}
      >
        pick dates
      </button>
    ),
}));
vi.mock("@/shared/components/ui/DateRangePicker", () => ({
  diffDays: () => 2,
  default: (p: {
    onStartChange: (d: string) => void;
    onEndChange: (d: string) => void;
  }) => (
    <button
      onClick={() => {
        p.onStartChange("2027-01-10");
        p.onEndChange("2027-01-11");
      }}
    >
      pick dates
    </button>
  ),
}));

import AssetBookingClient from "../AssetBookingClient";
import ServiceBookingClient from "../ServiceBookingClient";
import VenueBookingClient from "../VenueBookingClient";
import BookingConfigurationClient from "@/features/booking/components/BookingConfigurationClient";
import { useItemBookingStore } from "@/features/booking/store/useItemBookingStore";

const quoteFor = (over: object = {}) => ({
  itemsTotal: 700,
  subtotalAmount: 700,
  discountAmount: 0,
  voucherId: null,
  voucherCode: null,
  platformFeeAmount: 77.77,
  totalAmount: 777.77,
  currency: "PHP",
  billingRate: "one_time",
  unitPrice: 700,
  periods: 1,
  quantity: 1,
  startAt: "2027-01-10T10:00:00.000Z",
  endAt: "2027-01-10T13:00:00.000Z",
  ...over,
});

const refusal = (status: number, data: object) =>
  Object.assign(new Error("refused"), { response: { status, data } });

const show = (ui: ReactNode) =>
  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retryDelay: 0 } } })
      }
    >
      {ui}
    </QueryClientProvider>,
  );
const pay = () => screen.getByRole("button", { name: /Proceed to Payment/ });

beforeEach(() => {
  vi.resetAllMocks();
  h.listing = {
    id: "x1",
    name: "The listing",
    price: "500",
    billingRate: "one_time",
    status: "available",
    capacity: 100,
  };
  useItemBookingStore.getState().reset();
});

describe("a service", () => {
  const open = async (dates = "one day") => {
    show(<ServiceBookingClient serviceId="x1" />);
    await userEvent.click(screen.getByText(dates));
    await userEvent.type(
      screen.getByLabelText("Event Location / Venue"),
      "Manila",
    );
  };

  it("shows no total before a date is picked, and never a price per hour for a one-time rate", () => {
    show(<ServiceBookingClient serviceId="x1" />);
    expect(screen.getByText("₱500.00 / booking")).toBeInTheDocument();
    expect(
      screen.getByText("Pick a date to see the price."),
    ).toBeInTheDocument();
    expect(screen.queryByText("Total")).not.toBeInTheDocument();
    expect(h.api.previewServiceBookingPrice).not.toHaveBeenCalled();
  });

  it("books the quote and pays what the booking says", async () => {
    h.api.previewServiceBookingPrice.mockResolvedValue(quoteFor());
    h.api.bookService.mockResolvedValue({ id: "b1", totalAmount: "777.77" });
    await open();
    expect(await screen.findByText("₱777.77")).toBeInTheDocument();
    expect(screen.getByText("₱700.00 × 1 booking")).toBeInTheDocument();
    await userEvent.click(pay());
    await waitFor(() =>
      expect(h.push).toHaveBeenCalledWith("/booking/item-checkout"),
    );
    const sent = h.api.bookService.mock.calls[0][0];
    expect(sent).toMatchObject({
      quotedTotal: 777.77,
      scheduledDate: "2027-01-10T10:00:00.000Z",
      endDate: "2027-01-10T13:00:00.000Z",
    });
    // The API refuses a booking that sends its own total.
    expect(sent).not.toHaveProperty("totalAmount");
    expect(useItemBookingStore.getState()).toMatchObject({
      bookingId: "b1",
      totalAmount: 777.77,
    });
  });

  it("books days in a row as separate sessions, and says so (app#634)", async () => {
    h.api.previewServiceBookingPrice.mockResolvedValue(quoteFor());
    await open("days in a row");
    expect(screen.getByText(/Each day is its own session/)).toBeInTheDocument();
    await waitFor(() =>
      expect(h.api.previewServiceBookingPrice).toHaveBeenCalled(),
    );
    const { sessions, scheduledDate } =
      h.api.previewServiceBookingPrice.mock.calls[0][0];
    expect(scheduledDate).toBeUndefined();
    expect(
      sessions.map((s: { startAt: string; endAt: string }) => [
        new Date(s.startAt),
        new Date(s.endAt),
      ]),
    ).toEqual([
      [new Date("2027-01-10T18:00:00"), new Date("2027-01-10T21:00:00")],
      [new Date("2027-01-11T18:00:00"), new Date("2027-01-11T21:00:00")],
    ]);
  });

  it("books days with a gap as sessions, never the days between (app#634)", async () => {
    const sessions = [
      {
        startAt: "2027-01-10T10:00:00.000Z",
        endAt: "2027-01-10T13:00:00.000Z",
      },
      {
        startAt: "2027-01-13T10:00:00.000Z",
        endAt: "2027-01-13T13:00:00.000Z",
      },
    ];
    h.api.previewServiceBookingPrice.mockResolvedValue(
      quoteFor({ sessions, periods: 2 }),
    );
    h.api.bookService.mockResolvedValue({ id: "b2", totalAmount: "777.77" });
    await open("two days");
    expect(await screen.findByText("2 sessions")).toBeInTheDocument();
    expect(
      new Set(
        h.api.previewServiceBookingPrice.mock.calls[0][0].sessions.map(
          (s: { startAt: string }) => new Date(s.startAt).getDate(),
        ),
      ),
    ).toEqual(new Set([10, 13]));
    await userEvent.click(pay());
    await waitFor(() => expect(h.api.bookService).toHaveBeenCalled());
    const sent = h.api.bookService.mock.calls[0][0];
    // Booked as the quote listed them, with no one stretch across the gap.
    expect(sent.sessions).toEqual(sessions);
    expect(sent).not.toHaveProperty("scheduledDate");
    expect(sent).not.toHaveProperty("endDate");
    expect(useItemBookingStore.getState().sessions).toEqual(sessions);
  });

  it("books an hourly service on several days, a session each (app#634)", async () => {
    h.listing.billingRate = "hourly";
    h.api.previewServiceBookingPrice.mockResolvedValue(
      quoteFor({ billingRate: "hourly", periods: 6 }),
    );
    await open("days in a row");
    expect(
      screen.queryByText(/An hourly service is booked for one day at a time/),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(h.api.previewServiceBookingPrice).toHaveBeenCalled(),
    );
    expect(
      h.api.previewServiceBookingPrice.mock.calls[0][0].sessions,
    ).toHaveLength(2);
  });

  it("won't ask a price for sessions that overlap", async () => {
    h.api.previewServiceBookingPrice.mockResolvedValue(quoteFor());
    await open("days in a row");
    // 3 hours to 24: each evening ends at the next call time, still apart.
    for (let i = 0; i < 21; i++) {
      await userEvent.click(screen.getByRole("button", { name: "More hours" }));
    }
    expect(
      screen.queryByText(/These sessions overlap/),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(h.api.previewServiceBookingPrice).toHaveBeenCalled(),
    );
    h.api.previewServiceBookingPrice.mockClear();
    // 25: the first evening runs into the next one's call time.
    await userEvent.click(screen.getByRole("button", { name: "More hours" }));
    expect(screen.getByText(/These sessions overlap/)).toBeInTheDocument();
    await new Promise((r) => setTimeout(r, 600));
    expect(h.api.previewServiceBookingPrice).not.toHaveBeenCalled();
  });

  it("says the price couldn't be worked out, blocks booking, and tries again", async () => {
    h.api.previewServiceBookingPrice
      .mockRejectedValueOnce(refusal(500, {}))
      .mockRejectedValueOnce(refusal(500, {}))
      .mockResolvedValue(quoteFor());
    await open();
    expect(
      await screen.findByText("We couldn't work out the price."),
    ).toBeInTheDocument();
    expect(pay()).toBeDisabled();
    expect(screen.queryByText("Total")).not.toBeInTheDocument();
    await userEvent.click(screen.getByRole("button", { name: "Try again" }));
    expect(await screen.findByText("₱777.77")).toBeInTheDocument();
    expect(pay()).toBeEnabled();
  });

  it("shows the new price when it changed, without booking", async () => {
    h.api.previewServiceBookingPrice
      .mockResolvedValueOnce(quoteFor())
      .mockResolvedValue(quoteFor({ totalAmount: 888.88 }));
    h.api.bookService.mockRejectedValueOnce(
      refusal(409, { code: "PRICE_CHANGED", message: "The price has changed" }),
    );
    await open();
    await screen.findByText("₱777.77");
    await userEvent.click(pay());
    expect(
      await screen.findByText(/changed from ₱777.77 to ₱888.88/),
    ).toBeInTheDocument();
    expect(h.push).not.toHaveBeenCalled();

    h.api.bookService.mockResolvedValue({ id: "b1", totalAmount: 888.88 });
    await userEvent.click(pay());
    await waitFor(() => expect(h.push).toHaveBeenCalled());
    expect(h.api.bookService.mock.calls[1][0].quotedTotal).toBe(888.88);
  });

  it("applies a voucher code, and drops one that no longer holds", async () => {
    h.api.previewServiceBookingPrice.mockImplementation(
      async (p: { voucherCode?: string; endDate: string }) => {
        if (!p.voucherCode) return quoteFor();
        if (new Date(p.endDate).getHours() !== 21)
          throw refusal(400, { message: "This voucher has expired." });
        return quoteFor({ discountAmount: 50, totalAmount: 727.77 });
      },
    );
    await open();
    await screen.findByText("₱777.77");
    await userEvent.type(screen.getByLabelText("Voucher code"), "save");
    await userEvent.click(screen.getByRole("button", { name: "Apply" }));
    expect(await screen.findByText("₱727.77")).toBeInTheDocument();
    expect(screen.getByText("Voucher (SAVE)")).toBeInTheDocument();

    await userEvent.click(screen.getByRole("button", { name: "More hours" }));
    expect(
      await screen.findByText("This voucher has expired."),
    ).toBeInTheDocument();
    expect(await screen.findByText("₱777.77")).toBeInTheDocument();
  });
});

describe("gear", () => {
  const open = async () => {
    show(<AssetBookingClient assetId="x1" />);
    await userEvent.click(screen.getByText("pick dates"));
    await userEvent.click(screen.getByRole("button", { name: /Pickup/ }));
  };

  it("is priced in its own unit and books the quote", async () => {
    h.listing.billingRate = "hourly";
    h.api.previewAssetBookingPrice.mockResolvedValue(
      quoteFor({ billingRate: "hourly", periods: 48, quantity: 2 }),
    );
    h.api.bookAsset.mockResolvedValue({ id: "b2", totalAmount: 777.77 });
    await open();
    await userEvent.type(screen.getByLabelText("Pickup time"), "09:00");
    await userEvent.type(screen.getByLabelText("Return time"), "09:00");
    expect(
      await screen.findByText("₱700.00 × 48 hours × 2"),
    ).toBeInTheDocument();
    expect(screen.getByText("₱700.00 / hr")).toBeInTheDocument();
    expect(screen.queryByText(/\/ day/)).not.toBeInTheDocument();
    await userEvent.click(pay());
    await waitFor(() =>
      expect(h.push).toHaveBeenCalledWith("/booking/item-checkout"),
    );
    const sent = h.api.bookAsset.mock.calls[0][0];
    expect(sent.quotedTotal).toBe(777.77);
    expect(sent).not.toHaveProperty("totalAmount");
  });

  it("asks hourly gear for its pickup and return times (app#621)", async () => {
    h.listing.billingRate = "hourly";
    h.api.previewAssetBookingPrice.mockResolvedValue(
      quoteFor({ billingRate: "hourly", periods: 30 }),
    );
    await open();
    expect(h.api.previewAssetBookingPrice).not.toHaveBeenCalled();
    await userEvent.click(pay());
    expect(
      await screen.findByText("Please choose a pickup and a return time."),
    ).toBeInTheDocument();
    expect(h.api.bookAsset).not.toHaveBeenCalled();

    await userEvent.type(screen.getByLabelText("Pickup time"), "15:00");
    await userEvent.type(screen.getByLabelText("Return time"), "21:00");
    await waitFor(() =>
      expect(h.api.previewAssetBookingPrice).toHaveBeenCalled(),
    );
    const { startDate, endDate } =
      h.api.previewAssetBookingPrice.mock.calls.at(-1)![0];
    expect(new Date(startDate)).toEqual(new Date("2027-01-10T15:00:00"));
    expect(new Date(endDate)).toEqual(new Date("2027-01-11T21:00:00"));
  });

  it("books other gear by whole days, with no times asked", async () => {
    h.listing.billingRate = "daily";
    h.api.previewAssetBookingPrice.mockResolvedValue(quoteFor());
    await open();
    expect(screen.queryByLabelText("Pickup time")).not.toBeInTheDocument();
    await waitFor(() =>
      expect(h.api.previewAssetBookingPrice).toHaveBeenCalled(),
    );
    const { startDate, endDate } =
      h.api.previewAssetBookingPrice.mock.calls[0][0];
    expect(new Date(startDate)).toEqual(new Date("2027-01-10T00:00:00"));
    expect(new Date(endDate)).toEqual(new Date("2027-01-11T23:59:59"));
  });

  it("stays on the page and says why when the API refuses", async () => {
    h.api.previewAssetBookingPrice.mockResolvedValue(quoteFor());
    h.api.bookAsset.mockRejectedValue(
      refusal(409, {
        code: "AVAILABILITY_CONFLICT",
        message: "Those dates were just taken.",
      }),
    );
    await open();
    await screen.findByText("₱777.77");
    await userEvent.click(pay());
    expect(
      await screen.findByText("Those dates were just taken."),
    ).toBeInTheDocument();
    expect(h.push).not.toHaveBeenCalled();
  });
});

describe("a venue", () => {
  it("books the quote, extra guests included", async () => {
    h.listing.billingRate = "daily";
    h.api.previewVenueBookingPrice.mockResolvedValue(
      quoteFor({
        billingRate: "daily",
        periods: 2,
        needsApproval: false,
        extraGuests: 0,
        extraGuestsAmount: 0,
      }),
    );
    h.api.bookVenueDraft.mockResolvedValue({ bookingId: "b3" });
    show(<VenueBookingClient venueId="x1" />);
    await userEvent.click(screen.getByText("pick dates"));
    expect(await screen.findByText("₱700.00 × 2 days")).toBeInTheDocument();
    await userEvent.click(pay());
    await waitFor(() =>
      expect(h.push).toHaveBeenCalledWith(
        "/booking/venue/checkout?bookingId=b3&total=777.77&subtotal=700&serviceFee=77.77",
      ),
    );
    expect(h.api.bookVenueDraft.mock.calls[0][0].quotedTotal).toBe(777.77);
  });
});

describe("a package", () => {
  it("shows the total for every day and what leaving an item out saves", async () => {
    h.api.getPublicTemplate.mockResolvedValue({
      id: "t1",
      name: "Night out",
      estimatedTotal: 300,
      templateAssets: [
        {
          id: "line1",
          isOptional: true,
          agreedPrice: 1,
          asset: { name: "Lights" },
        },
      ],
      templateServices: [],
    });
    h.api.previewPackagePrice.mockImplementation(
      async (p: { excludedAssetIds: string[] }) => {
        const out = p.excludedAssetIds.includes("line1");
        return quoteFor({
          billingRate: "daily",
          periods: 2,
          totalAmount: out ? 500 : 777.77,
          fullTotalAmount: 777.77,
          optionalItems: [
            { id: "line1", kind: "asset", totalAmount: 277.77, included: !out },
          ],
        });
      },
    );
    h.api.bookFromTemplate.mockResolvedValue({
      booking: { id: "b4" },
      eventId: "e4",
    });
    show(<BookingConfigurationClient />);
    expect(await screen.findByText("Price for one day")).toBeInTheDocument();
    expect(screen.queryByText("Total")).not.toBeInTheDocument();

    await userEvent.click(screen.getByText("pick dates"));
    expect(await screen.findByText("₱700.00 × 2 days")).toBeInTheDocument();
    await userEvent.click(screen.getByRole("checkbox", { name: /Lights/ }));
    expect(await screen.findByText("₱500.00")).toBeInTheDocument();
    expect(screen.getByText(/You.re saving/)).toHaveTextContent("277.77");

    await userEvent.click(pay());
    await waitFor(() => expect(h.push).toHaveBeenCalledWith("/checkout"));
    expect(h.api.bookFromTemplate.mock.calls[0][0]).toMatchObject({
      quotedTotal: 500,
      excludedAssetIds: ["line1"],
    });
  });
});
