"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  checkInPerson,
  type CheckInPersonResult,
} from "@/features/booking/api/bookings";
import { personCheckInMessage } from "@/features/booking/lib/doorErrors";
import {
  personalCodeFromScan,
  personPhotoUrl,
} from "@/shared/lib/personalCode";
import { ModeTab, ScanResult, ScanState } from "./types";

/** What to send again once the door has answered a question. */
interface Pending {
  code: string;
  eventId?: string;
}

export const NOT_A_PERSONAL_QR =
  "That isn't a FoxPassport personal QR. Ask them to open My QR in the app.";

export function useQRScanner() {
  const scannerRef = useRef<any>(null);
  const fileScannerRef = useRef<any>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [activeTab, setActiveTab] = useState<ModeTab>("camera");
  const [scanState, setScanState] = useState<ScanState>("idle");
  const [lastResult, setLastResult] = useState<ScanResult | null>(null);
  const [isStarting, setIsStarting] = useState(false);
  const [isProcessingFile, setIsProcessingFile] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  // Synchronous re-entrancy guard — a ref so the check inside
  // handleScanSuccess sees the latest value immediately, unlike state
  // (which batches). `isProcessing` above mirrors it for the UI.
  const processingRef = useRef(false);
  // The scan the door is being asked about (which event, or a declined
  // guest's answer), kept so the answer can send it again.
  const pendingRef = useRef<Pending | null>(null);

  const stopScanner = useCallback(async () => {
    if (scannerRef.current) {
      try {
        const isRunning = scannerRef.current.isScanning;
        if (isRunning) await scannerRef.current.stop();
      } catch {
        // ignore stop errors
      }
      scannerRef.current = null;
    }
  }, []);

  const send = useCallback(async (pending: Pending, changeAnswer = false) => {
    if (processingRef.current) return;
    processingRef.current = true;
    setIsProcessing(true);
    try {
      const res: CheckInPersonResult = await checkInPerson({
        personalCode: pending.code,
        ...(pending.eventId ? { eventId: pending.eventId } : {}),
        ...(changeAnswer ? { changeAnswer: true } : {}),
      });
      if (res.status === "checked_in") {
        pendingRef.current = null;
        setScanState("success");
        setLastResult({
          personName: res.person.name,
          personPhoto: personPhotoUrl(res.person.photo),
          eventName: res.event.name,
          bookingId: res.bookingId,
          message: res.payoutTriggered
            ? "Checked in — payout released to your account!"
            : "Checked in",
        });
      } else if (res.status === "choose") {
        pendingRef.current = pending;
        setScanState("choose");
        setLastResult({
          personName: res.person.name,
          choices: res.choices.map((c) => ({
            eventId: c.eventId,
            eventName: c.eventName,
          })),
        });
      } else {
        // A guest who said no is stopped; nothing is checked in yet.
        pendingRef.current = { code: pending.code, eventId: res.event.id };
        setScanState("declined");
        setLastResult({
          personName: res.person.name,
          personPhoto: personPhotoUrl(res.person.photo),
          eventName: res.event.name,
          bookingId: res.bookingId,
        });
      }
    } catch (err: unknown) {
      pendingRef.current = null;
      const message = personCheckInMessage(err);
      const already =
        (err as { response?: { status?: number } })?.response?.status === 409 &&
        /already checked in/i.test(message);
      setScanState(already ? "already_checked_in" : "error");
      setLastResult({ message });
    } finally {
      processingRef.current = false;
      setIsProcessing(false);
      setIsProcessingFile(false);
    }
  }, []);

  const handleScanSuccess = useCallback(
    async (decodedText: string) => {
      if (processingRef.current) return;
      await stopScanner();

      const code = personalCodeFromScan(decodedText);
      if (!code) {
        // An old ticket QR, a perk QR or some other link: never sent.
        setScanState("error");
        setLastResult({ message: NOT_A_PERSONAL_QR });
        setIsProcessingFile(false);
        return;
      }
      await send({ code });
    },
    [stopScanner, send],
  );

  /** The door picked one of the person's events. */
  const chooseEvent = useCallback(
    async (eventId: string) => {
      const pending = pendingRef.current;
      if (!pending) return;
      await send({ code: pending.code, eventId });
    },
    [send],
  );

  /** A guest who said no has changed their mind: accept and check them in. */
  const confirmChangedMind = useCallback(async () => {
    const pending = pendingRef.current;
    if (!pending) return;
    await send(pending, true);
  }, [send]);

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    // So picking the same file again still fires a change.
    e.target.value = "";
    if (!file) return;

    // A PDF or EXE would only fail later as "no QR code in this image",
    // which doesn't say what was wrong with it.
    if (!file.type.startsWith("image/")) {
      setScanState("error");
      setLastResult({
        message:
          "That file isn't an image. Upload a PNG, JPG or WebP screenshot of the QR code.",
      });
      return;
    }

    setIsProcessingFile(true);
    try {
      if (fileScannerRef.current) {
        try {
          await fileScannerRef.current.clear();
        } catch {
          // ignore cleanup errors
        }
        fileScannerRef.current = null;
      }
      const { Html5Qrcode } = await import("html5-qrcode");
      const html5QrCode = new Html5Qrcode("qr-file-reader-hidden");
      fileScannerRef.current = html5QrCode;
      const decodedText = await html5QrCode.scanFile(file, true);
      handleScanSuccess(decodedText);
    } catch {
      setIsProcessingFile(false);
      setScanState("error");
      setLastResult({
        message:
          "Could not detect a valid QR code in this image. Try another screenshot or use the camera.",
      });
    }
  };

  const startScanner = useCallback(async () => {
    if (isStarting || scannerRef.current) return;
    setIsStarting(true);
    setScanState("scanning");
    setLastResult(null);
    processingRef.current = false;

    try {
      const { Html5QrcodeScanner } = await import("html5-qrcode");
      const scanner = new Html5QrcodeScanner(
        "qr-reader",
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
          rememberLastUsedCamera: true,
        },
        false,
      );
      scannerRef.current = scanner;
      scanner.render(handleScanSuccess, () => {});
    } catch {
      setScanState("error");
      setLastResult({
        message: "Camera access denied or webcam not available on this device.",
      });
    } finally {
      setIsStarting(false);
    }
  }, [isStarting, handleScanSuccess]);

  const reset = useCallback(async () => {
    await stopScanner();
    setScanState("idle");
    setLastResult(null);
    pendingRef.current = null;
    if (fileInputRef.current) fileInputRef.current.value = "";
  }, [stopScanner]);

  const switchTab = useCallback(
    async (tab: ModeTab) => {
      await stopScanner();
      setActiveTab(tab);
      setScanState("idle");
    },
    [stopScanner],
  );

  useEffect(() => {
    return () => {
      stopScanner();
    };
  }, [stopScanner]);

  return {
    activeTab,
    scanState,
    lastResult,
    isStarting,
    isProcessingFile,
    isProcessing,
    containerRef,
    fileInputRef,
    startScanner,
    stopScanner,
    reset,
    switchTab,
    chooseEvent,
    confirmChangedMind,
    handleFileUpload,
  };
}
