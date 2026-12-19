import "@testing-library/jest-dom";
import { describe, it, expect, vi, beforeEach } from "vitest";
import { act, render, renderHook, screen, fireEvent } from "@testing-library/react";
import type React from "react";

/**
 * WUIX-04 (app#592): the web door releases the camera, and every way a scan
 * can fail says what happened and offers the right way on.
 */

const checkInPerson = vi.hoisted(() => vi.fn());
vi.mock("@/features/booking/api/bookings", () => ({ checkInPerson }));
const scanFile = vi.hoisted(() => vi.fn());
const clearScanner = vi.hoisted(() => vi.fn(async () => {}));
const render_ = vi.hoisted(() => vi.fn());
vi.mock("html5-qrcode", () => ({
  Html5Qrcode: vi.fn(() => ({ scanFile, clear: vi.fn() })),
  // The live camera widget: render() to start, clear() to stop. It has no
  // stop() or isScanning.
  Html5QrcodeScanner: vi.fn(() => ({ render: render_, clear: clearScanner })),
}));

import {
  useQRScanner,
  NO_CONNECTION,
} from "@/app/creator-dashboard/_components/scanner/useQRScanner";
import { ScanResultFeedback } from "@/app/creator-dashboard/_components/scanner/ScanResultFeedback";
import type { ScanResult } from "@/app/creator-dashboard/_components/scanner/types";

const CODE = "ab".repeat(16);
const image = new File(["x"], "qr.png", { type: "image/png" });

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

const checkedIn = {
  status: "checked_in",
  person: { name: "Ada Reyes", photo: null },
  event: { id: "e1", name: "Launch" },
  bookingId: "b1",
  role: "guest",
  payoutTriggered: false,
};

beforeEach(() => {
  checkInPerson.mockReset();
  scanFile.mockReset();
  clearScanner.mockClear();
  render_.mockClear();
});

describe("scanner camera teardown", () => {
  it("releases the camera on Cancel", async () => {
    const { result } = renderHook(() => useQRScanner());
    await act(async () => {
      await result.current.startScanner();
    });
    expect(render_).toHaveBeenCalled();
    await act(async () => {
      await result.current.reset();
    });
    expect(clearScanner).toHaveBeenCalledTimes(1);
    expect(result.current.scanState).toBe("idle");
  });

  it("releases the camera when switching to upload", async () => {
    const { result } = renderHook(() => useQRScanner());
    await act(async () => {
      await result.current.startScanner();
    });
    await act(async () => {
      await result.current.switchTab("upload");
    });
    expect(clearScanner).toHaveBeenCalledTimes(1);
  });

  it("releases the camera when the page goes away", async () => {
    const { result, unmount } = renderHook(() => useQRScanner());
    await act(async () => {
      await result.current.startScanner();
    });
    unmount();
    expect(clearScanner).toHaveBeenCalledTimes(1);
  });
});

describe("scanner failures and recovery", () => {
  it("keeps the code after a network failure, and Try again resends it", async () => {
    checkInPerson.mockRejectedValueOnce(new Error("Network Error"));
    const { result } = renderHook(() => useQRScanner());
    await scan(result, `https://fox.test/u/${CODE}`);
    expect(result.current.scanState).toBe("error");
    expect(result.current.lastResult).toMatchObject({
      errorKind: "network",
      message: NO_CONNECTION,
    });

    checkInPerson.mockResolvedValueOnce(checkedIn);
    await act(async () => {
      await result.current.retry();
    });
    expect(checkInPerson).toHaveBeenCalledTimes(2);
    expect(checkInPerson).toHaveBeenLastCalledWith({ personalCode: CODE });
    expect(result.current.scanState).toBe("success");
  });

  it("marks a refusal from the API as a check-in failure, with nothing to resend", async () => {
    checkInPerson.mockRejectedValueOnce(
      Object.assign(new Error("403"), { response: { status: 403, data: {} } }),
    );
    const { result } = renderHook(() => useQRScanner());
    await scan(result, `https://fox.test/u/${CODE}`);
    expect(result.current.lastResult?.errorKind).toBe("checkin");
    await act(async () => {
      await result.current.retry();
    });
    expect(checkInPerson).toHaveBeenCalledTimes(1);
  });

  it("marks a QR that isn't a personal one as unreadable", async () => {
    const { result } = renderHook(() => useQRScanner());
    await scan(result, "https://example.com/not-a-pass");
    expect(result.current.lastResult?.errorKind).toBe("read");
    expect(checkInPerson).not.toHaveBeenCalled();
  });
});

describe("scan failure screen", () => {
  const show = (lastResult: ScanResult, extra: Partial<React.ComponentProps<typeof ScanResultFeedback>> = {}) => {
    const props = {
      scanState: "error" as const,
      lastResult,
      onReset: vi.fn(),
      onChooseEvent: vi.fn(),
      onConfirmChangedMind: vi.fn(),
      onRetry: vi.fn(),
      onUseUpload: vi.fn(),
      ...extra,
    };
    render(<ScanResultFeedback {...props} />);
    return props;
  };

  it("offers Try again and Scan someone else after a network failure", () => {
    const p = show({ errorKind: "network", message: NO_CONNECTION });
    expect(screen.getByText("No connection")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /try again/i }));
    expect(p.onRetry).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Scan someone else" }));
    expect(p.onReset).toHaveBeenCalled();
  });

  it("offers upload or the camera again when the camera is unavailable", () => {
    const p = show({ errorKind: "camera", message: "Camera access denied" });
    expect(screen.getByText("Camera unavailable")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /upload a screenshot instead/i }));
    expect(p.onUseUpload).toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Try the camera again" }));
    expect(p.onReset).toHaveBeenCalled();
  });

  it.each([
    ["read", "Couldn't read that code"],
    ["checkin", "Check-In Failed"],
  ] as const)("shows %s failures with their title and Scan again", (kind, title) => {
    const p = show({ errorKind: kind, message: "detail" });
    expect(screen.getByText(title)).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /scan again/i }));
    expect(p.onReset).toHaveBeenCalled();
  });
});
