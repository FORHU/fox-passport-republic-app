"use client";

import React from "react";
import { useQRScanner } from "./scanner/useQRScanner";
import { ScannerHeader } from "./scanner/ScannerHeader";
import { ScannerModeTabs } from "./scanner/ScannerModeTabs";
import { PhotoSnapUploader } from "./scanner/PhotoSnapUploader";
import { LiveCameraScanner } from "./scanner/LiveCameraScanner";
import { ScanResultFeedback } from "./scanner/ScanResultFeedback";

export default function QRScannerClient() {
  const {
    activeTab,
    scanState,
    lastResult,
    isStarting,
    isProcessingFile,
    isProcessing,
    containerRef,
    fileInputRef,
    startScanner,
    reset,
    switchTab,
    chooseEvent,
    confirmChangedMind,
    retry,
    handleFileUpload,
  } = useQRScanner();

  const isFeedbackState =
    scanState === "success" ||
    scanState === "already_checked_in" ||
    scanState === "choose" ||
    scanState === "declined" ||
    scanState === "error";

  return (
    <div className="glass-panel rounded-3xl p-4 sm:p-8 max-w-lg w-full mx-auto border border-white/10 bg-surface/95 shadow-2xl">
      {/* Hidden element for file scanning */}
      <div id="qr-file-reader-hidden" className="hidden" />

      {/* Header */}
      <ScannerHeader />

      {/* Mode Tabs */}
      {!isFeedbackState && (
        <ScannerModeTabs activeTab={activeTab} onSelectTab={switchTab} />
      )}

      {/* Upload QR Screenshot / Phone Snap */}
      {activeTab === "upload" && scanState === "idle" && (
        <PhotoSnapUploader
          fileInputRef={fileInputRef}
          onFileUpload={handleFileUpload}
          isProcessingFile={isProcessingFile}
        />
      )}

      {/* Live Camera Scanner */}
      {(activeTab === "camera" || scanState === "scanning") && (
        <LiveCameraScanner
          scanState={scanState}
          isStarting={isStarting}
          containerRef={containerRef}
          onStartScanner={startScanner}
          onCancel={reset}
        />
      )}

      {/* Result Feedback states (success / already checked in / error).
          A live region, so the outcome is announced; failures as alerts. */}
      <div
        role={scanState === "error" ? "alert" : "status"}
        aria-live={scanState === "error" ? "assertive" : "polite"}
      >
        <ScanResultFeedback
          scanState={scanState}
          lastResult={lastResult}
          onReset={reset}
          onChooseEvent={chooseEvent}
          onConfirmChangedMind={confirmChangedMind}
          onRetry={retry}
          onUseUpload={() => switchTab("upload")}
          isProcessing={isProcessing}
        />
      </div>
    </div>
  );
}
