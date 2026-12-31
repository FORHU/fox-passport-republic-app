import "@testing-library/jest-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, render, screen } from "@testing-library/react";

const h = vi.hoisted(() => ({
  ready: undefined as (() => void) | undefined,
}));
vi.mock("@stripe/react-stripe-js", () => ({
  useStripe: () => null,
  useElements: () => null,
  PaymentElement: ({ onReady }: { onReady?: () => void }) => {
    h.ready = onReady;
    return null;
  },
}));

import StripePaymentForm from "../StripePaymentForm";

describe("a payment form that doesn't load", () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());
  const wait = (ms: number) => act(() => vi.advanceTimersByTime(ms));

  it("says so after a while, and stops saying it if the form still comes", () => {
    render(<StripePaymentForm totalAmount={100} />);
    wait(14_000);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
    wait(1_000);
    expect(screen.getByRole("alert")).toHaveTextContent(
      "nothing has been paid on this page",
    );
    act(() => h.ready?.());
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("says nothing when the form loads in time", () => {
    render(<StripePaymentForm totalAmount={100} />);
    act(() => h.ready?.());
    wait(60_000);
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });
});
