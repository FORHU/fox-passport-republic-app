import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import type React from "react";

/** app#515: the web door scans a citizen's personal QR (api#605). */

const checkInPerson = vi.hoisted(() => vi.fn());
vi.mock("@/features/booking/api/bookings", () => ({ checkInPerson }));
const scanFile = vi.hoisted(() => vi.fn());
vi.mock("html5-qrcode", () => ({
  Html5Qrcode: vi.fn(() => ({ scanFile, clear: vi.fn() })),
}));

import {
  useQRScanner,
  NOT_A_PERSONAL_QR,
} from "@/app/creator-dashboard/_components/scanner/useQRScanner";

const CODE = "ab".repeat(16);
const image = new File(["x"], "qr.png", { type: "image/png" });

/** The QR read from a picture; the camera hands the same text on. */
const scan = async (
  result: { current: ReturnType<typeof useQRScanner> },
  text: string,
) => {
  scanFile.mockResolvedValue(text);
  await act(async () => {
    await result.current.handleFileUpload({
      target: { files: [image], value: "" },
    } as unknown as React.ChangeEvent<HTMLInputElement>);
  });
};

const apiError = (status: number, message?: string) =>
  Object.assign(new Error(`status ${status}`), {
    response: { status, data: message ? { message } : {} },
  });

const checkedIn = {
  status: "checked_in",
  person: { name: "Ada Reyes", photo: "p.png" },
  event: { id: "e1", name: "Launch" },
  bookingId: "b1",
  role: "guest",
  payoutTriggered: false,
};

beforeEach(() => {
  checkInPerson.mockReset();
  scanFile.mockReset();
});

describe("web door: a personal QR", () => {
  it("sends the code in the link and shows who is in", async () => {
    checkInPerson.mockResolvedValue(checkedIn);
    const { result } = renderHook(() => useQRScanner());

    await scan(result, `https://fox.test/u/${CODE}`);

    expect(checkInPerson).toHaveBeenCalledWith({ personalCode: CODE });
    expect(result.current.scanState).toBe("success");
    expect(result.current.lastResult).toMatchObject({
      personName: "Ada Reyes",
      eventName: "Launch",
      bookingId: "b1",
    });
    expect(result.current.lastResult?.personPhoto).toMatch(/\/p\.png$/);
  });

  it("says when the first check-in released the payout", async () => {
    checkInPerson.mockResolvedValue({ ...checkedIn, payoutTriggered: true });
    const { result } = renderHook(() => useQRScanner());

    await scan(result, `https://fox.test/u/${CODE}`);

    expect(result.current.lastResult?.message).toMatch(/payout released/i);
  });

  it("never sends a QR that is not a personal one", async () => {
    const { result } = renderHook(() => useQRScanner());

    for (const other of [
      "TKT-123",
      `https://fox.test/event/${CODE}`,
      "https://fox.test/u/not-a-code",
      CODE,
    ]) {
      await scan(result, other);
      expect(result.current.scanState).toBe("error");
      expect(result.current.lastResult?.message).toBe(NOT_A_PERSONAL_QR);
    }
    expect(checkInPerson).not.toHaveBeenCalled();
  });
});

describe("web door: a person on two events", () => {
  const choose = {
    status: "choose",
    person: { name: "Jo" },
    choices: [
      { eventId: "e1", eventName: "Launch", startAt: "", endAt: "" },
      { eventId: "e2", eventName: "Party", startAt: "", endAt: "" },
    ],
  };

  it("asks which, then sends the scan again with that event", async () => {
    checkInPerson.mockResolvedValueOnce(choose);
    const { result } = renderHook(() => useQRScanner());

    await scan(result, `https://fox.test/u/${CODE}`);
    expect(result.current.scanState).toBe("choose");
    expect(result.current.lastResult?.choices).toEqual([
      { eventId: "e1", eventName: "Launch" },
      { eventId: "e2", eventName: "Party" },
    ]);

    checkInPerson.mockResolvedValueOnce(checkedIn);
    await act(() => result.current.chooseEvent("e2"));

    expect(checkInPerson).toHaveBeenLastCalledWith({
      personalCode: CODE,
      eventId: "e2",
    });
    expect(result.current.scanState).toBe("success");
  });
});

describe("web door: a guest who said no", () => {
  const declined = {
    status: "declined",
    person: { name: "Jo", photo: null },
    event: { id: "e1", name: "Launch" },
    bookingId: "b1",
  };

  it("is stopped, and nothing is sent again until they say yes", async () => {
    checkInPerson.mockResolvedValueOnce(declined);
    const { result } = renderHook(() => useQRScanner());

    await scan(result, `https://fox.test/u/${CODE}`);

    expect(result.current.scanState).toBe("declined");
    expect(checkInPerson).toHaveBeenCalledTimes(1);

    checkInPerson.mockResolvedValueOnce(checkedIn);
    await act(() => result.current.confirmChangedMind());

    expect(checkInPerson).toHaveBeenLastCalledWith({
      personalCode: CODE,
      eventId: "e1",
      changeAnswer: true,
    });
    expect(result.current.scanState).toBe("success");
  });

  it("checks nobody in when the door says not now", async () => {
    checkInPerson.mockResolvedValueOnce(declined);
    const { result } = renderHook(() => useQRScanner());
    await scan(result, `https://fox.test/u/${CODE}`);

    await act(() => result.current.reset());
    await act(() => result.current.confirmChangedMind());

    expect(checkInPerson).toHaveBeenCalledTimes(1);
    expect(result.current.scanState).toBe("idle");
  });
});

describe("web door: refusals", () => {
  it("refuses kindly, without the API's own text", async () => {
    checkInPerson.mockRejectedValue(
      apiError(403, "Unauthorized — you are not the host of this event"),
    );
    const { result } = renderHook(() => useQRScanner());

    await scan(result, `https://fox.test/u/${CODE}`);

    expect(result.current.scanState).toBe("error");
    expect(result.current.lastResult?.message).toMatch(
      /can't check guests in for this event/i,
    );
  });

  it("shows the API's plain reason when the person isn't on an event today", async () => {
    checkInPerson.mockRejectedValue(
      apiError(404, "Not on an event here today"),
    );
    const { result } = renderHook(() => useQRScanner());

    await scan(result, `https://fox.test/u/${CODE}`);

    expect(result.current.scanState).toBe("error");
    expect(result.current.lastResult?.message).toBe(
      "Not on an event here today",
    );
  });

  it("calls a repeat scan already checked in, not a failure", async () => {
    checkInPerson.mockRejectedValue(apiError(409, "Already checked in"));
    const { result } = renderHook(() => useQRScanner());

    await scan(result, `https://fox.test/u/${CODE}`);

    expect(result.current.scanState).toBe("already_checked_in");
  });
});
