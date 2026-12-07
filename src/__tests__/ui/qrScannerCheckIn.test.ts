import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type React from "react";

const checkInBooking = vi.hoisted(() => vi.fn());
vi.mock("@/features/booking/api/bookings", () => ({ checkInBooking }));

import { useQRScanner } from "@/app/creator-dashboard/_components/scanner/useQRScanner";

const submitCode = async (
  result: { current: ReturnType<typeof useQRScanner> },
  code: string,
) => {
  act(() => result.current.setManualCode(code));
  await act(async () => {
    result.current.handleManualSubmit({
      preventDefault: () => {},
    } as React.FormEvent);
  });
};

beforeEach(() => {
  checkInBooking.mockReset();
});

/** The booking scan hands its booking on, so the door team sees its guests. */
describe("QR scanner booking check-in", () => {
  it("keeps the checked-in booking's id", async () => {
    checkInBooking.mockResolvedValue({ id: "b1", status: "completed" });
    const { result } = renderHook(() => useQRScanner());
    await submitCode(result, "TKT-1");
    expect(result.current.scanState).toBe("success");
    expect(result.current.lastResult?.bookingId).toBe("b1");
  });

  it("refuses kindly, without the API's own text", async () => {
    const forbidden = Object.assign(
      new Error("Request failed with status code 403"),
      {
        response: {
          status: 403,
          data: { message: "Unauthorized — you are not the host of this event" },
        },
      },
    );
    checkInBooking.mockImplementation(() => Promise.reject(forbidden));
    const { result } = renderHook(() => useQRScanner());
    await submitCode(result, "TKT-1");
    expect(result.current.scanState).toBe("error");
    expect(result.current.lastResult?.message).toMatch(
      /can't check guests in for this event/i,
    );
    expect(result.current.lastResult?.bookingId).toBeUndefined();
  });
});
