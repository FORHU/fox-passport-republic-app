import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { PriceSummary } from "../PriceSummary";
import type { PriceQuote } from "@/features/booking/api/bookings";

vi.mock("@/shared/providers/CurrencyProvider", () => ({
  useOptionalCurrency: () => null,
  useCurrency: () => ({
    currency: "PHP",
    format: (n: number) => `₱${n.toFixed(2)}`,
  }),
}));

const quote = (billingRate: string, itemsTotal: number): PriceQuote => ({
  itemsTotal,
  subtotalAmount: itemsTotal,
  discountAmount: 0,
  voucherId: null,
  voucherCode: null,
  platformFeeAmount: 0,
  totalAmount: itemsTotal,
  currency: "PHP",
  billingRate,
  unitPrice: 500,
  periods: 1,
  quantity: 3,
  startAt: "2027-01-10T00:00:00.000Z",
  endAt: "2027-01-11T00:00:00.000Z",
});

const show = (q: PriceQuote) =>
  render(
    <PriceSummary
      price={
        {
          quote: q,
          isLoading: false,
          error: null,
          retry: vi.fn(),
          changedFrom: null,
          voucher: { code: "" },
        } as never
      }
      priceLabel="Rental price"
      waitingFor="Pick your dates."
    />,
  );

/** Flat-rate gear is one price whatever the quantity (api#859). */
describe("PriceSummary for gear", () => {
  it("doesn't multiply a flat rate by the quantity", () => {
    show(quote("flat", 500));
    const row = screen.getByText(/1 booking/);
    expect(row.textContent).not.toMatch(/× 3/);
  });

  it("still shows the quantity a one-time rate is charged for", () => {
    show(quote("one_time", 1500));
    expect(screen.getByText(/1 booking/).textContent).toMatch(/× 3/);
  });
});
