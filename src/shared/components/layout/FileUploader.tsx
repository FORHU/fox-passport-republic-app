"use client";

import React, { useCallback, useEffect, useId, useRef, useState } from "react";
import { toast } from "sonner";
import { useFileUpload } from "@/shared/hooks/useFileUpload";
import { FilePreviewModal } from "@/shared/components/ui/FilePreviewModal";
import {
  Upload,
  X,
  Eye,
  FileText,
  CheckCircle2,
  Loader2,
  Image as ImageIcon,
} from "lucide-react";
import {
  FILE_EMPTY,
  FILE_PDF_ONLY,
  FILE_UNSUPPORTED,
  UPLOAD_ACCEPT,
  UPLOAD_HINT,
  acceptsFileType,
  isWordFile,
} from "@/shared/lib/uploadRules";

/** Read out by a screen reader as the upload moves on. */
const STATUS_TEXT = {
  idle: "",
  uploading: "Uploading file",
  success: "File uploaded",
  error: "File not uploaded",
};

interface FileUploaderProps {
  label: string;
  onUploadComplete: (fileId: string) => void;
  accept?: string;
  maxSizeMB?: number;
  /** Returns an error message to reject the file (e.g. duplicate check), or null to allow it. */
  validateFile?: (file: File) => string | null;
  /** Called once a file has been picked and passed validation, before upload starts. */
  onFileSelected?: (file: File) => void;
  /** Called when the slot is cleared, either manually or after a failed/rejected selection. */
  onFileCleared?: () => void;
  /** An identity document: stored in the private bucket, never at a public URL. */
  private?: boolean;
  /**
   * `portfolio`: a portfolio / resume, PDF or Word only (app#371), into the
   * private bucket. Sets the accepted types unless `accept` is given.
   */
  purpose?: "document" | "portfolio";
}

export default function FileUploader({
  label,
  onUploadComplete,
  purpose = "document",
  accept = UPLOAD_ACCEPT[purpose],
  maxSizeMB = 15,
  validateFile,
  onFileSelected,
  onFileCleared,
  private: isPrivateProp = false,
}: FileUploaderProps) {
  const isPortfolio = purpose === "portfolio";
  // A portfolio has nowhere to go but the private bucket.
  const isPrivate = isPrivateProp || isPortfolio;
  const { uploadFile, uploadPrivateFile } = useFileUpload();
  const [fileName, setFileName] = useState<string | null>(null);
  const [status, setStatus] = useState<
    "idle" | "uploading" | "success" | "error"
  >("idle");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const slotRef = useRef<HTMLDivElement>(null);
  const inputId = useId();
  // The preview reads the picked file from memory: no request, and it works
  // for private identity documents, which have no public URL.
  const [file, setFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!previewUrl) return;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  const openPreview = () => {
    if (file) setPreviewUrl(URL.createObjectURL(file));
  };
  const closePreview = useCallback(() => setPreviewUrl(null), []);

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const pdfOnly = accept === "application/pdf";

    if (file.size === 0) {
      toast.error(FILE_EMPTY);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // File type validation. A portfolio uses the shared rules, which also
    // read a typeless Word file by its name.
    const acceptedTypes = accept.split(",").map((t) => t.trim());
    const matchesType = isPortfolio
      ? acceptsFileType(file, "portfolio")
      : acceptedTypes.some((type) => {
          if (type.endsWith("/*"))
            return file.type.startsWith(type.replace("/*", "/"));
          return file.type === type;
        });
    if (!matchesType) {
      toast.error(
        pdfOnly
          ? FILE_PDF_ONLY
          : isPortfolio
            ? FILE_UNSUPPORTED.portfolio
            : FILE_UNSUPPORTED.document,
      );
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    // Basic size validation
    if (file.size > maxSizeMB * 1024 * 1024) {
      toast.error(`File too large. Maximum size is ${maxSizeMB}MB.`);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    const validationError = validateFile?.(file);
    if (validationError) {
      toast.error(validationError);
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setFileName(file.name);
    setFile(file);
    setStatus("uploading");
    onFileSelected?.(file);

    // The input is off while it uploads, which would drop the keyboard focus
    // to the top of the page: the slot holds it until there is a button.
    if (document.activeElement === e.target) slotRef.current?.focus();

    const result = isPrivate
      ? await uploadPrivateFile(file, purpose)
      : await uploadFile(file);

    if (result) {
      setStatus("success");
      onUploadComplete(result.fileId);
    } else {
      setStatus("error");
      setFile(null);
      onFileCleared?.();
    }
  };

  const reset = () => {
    setFileName(null);
    setFile(null);
    setStatus("idle");
    if (fileInputRef.current) fileInputRef.current.value = "";
    onFileCleared?.();
  };

  // The buttons are there now; take the focus on from the slot.
  useEffect(() => {
    if (document.activeElement !== slotRef.current) return;
    if (status === "success" || status === "error")
      slotRef.current?.querySelector<HTMLElement>("button:enabled")?.focus();
  }, [status]);

  const isImage = fileName?.match(/\.(jpg|jpeg|png|gif|webp)$/i);
  // A browser can't show a Word file, so it has no preview.
  const canPreview = !!file && !isWordFile(file);

  return (
    <div className="space-y-2">
      <label
        htmlFor={inputId}
        className="text-xs font-bold text-white/50 uppercase tracking-widest block"
      >
        {label}
      </label>

      <div
        ref={slotRef}
        tabIndex={-1}
        className={`relative group h-32 rounded-2xl border-2 border-dashed transition-all duration-300 flex flex-col items-center justify-center p-4 overflow-hidden focus:outline-2 focus:outline-offset-2 focus:outline-accent has-[input:focus-visible]:outline-2 has-[input:focus-visible]:outline-offset-2 has-[input:focus-visible]:outline-accent
          ${status === "idle" ? "border-white/10 hover:border-accent/40 bg-white/5" : ""}
          ${status === "uploading" ? "border-accent/50 bg-accent/5" : ""}
          ${status === "success" ? "border-green-500/50 bg-green-500/5" : ""}
          ${status === "error" ? "border-red-500/50 bg-red-500/5" : ""}
        `}
      >
        <input
          id={inputId}
          type="file"
          ref={fileInputRef}
          onChange={handleFileChange}
          accept={accept}
          className="absolute inset-0 opacity-0 cursor-pointer z-10 disabled:cursor-not-allowed"
          disabled={status === "uploading" || status === "success"}
        />

        {status === "idle" && (
          <>
            <div className="w-10 h-10 rounded-full bg-white/5 flex items-center justify-center mb-2 group-hover:scale-110 transition-transform">
              <Upload
                className="text-white/40 group-hover:text-accent"
                size={20}
              />
            </div>
            <p className="text-xs text-white/40 group-hover:text-white/60 text-center font-medium">
              Click or drag to upload <br />
              <span className="text-[10px] opacity-60">
                {accept === "application/pdf"
                  ? "PDF only"
                  : UPLOAD_HINT[purpose]}{" "}
                (Max {maxSizeMB}MB)
              </span>
            </p>
          </>
        )}

        <p role="status" className="sr-only">
          {STATUS_TEXT[status]}
        </p>

        {status === "uploading" && (
          <>
            <Loader2 className="text-accent animate-spin mb-2" size={24} />
            <p className="text-xs text-accent font-bold animate-pulse">
              Uploading {fileName}...
            </p>
          </>
        )}

        {status === "success" && (
          <>
            <div className="flex items-center gap-2 w-full">
              {/* Above the (disabled) file input that covers the whole slot. */}
              <button
                type="button"
                onClick={openPreview}
                disabled={!canPreview}
                aria-label={
                  canPreview ? `Preview ${fileName}` : (fileName ?? undefined)
                }
                className="flex-1 min-w-0 flex items-center gap-3 text-left rounded-xl -m-1 p-1 hover:bg-white/5 transition-colors relative z-20 cursor-pointer disabled:cursor-default"
              >
                <div className="w-10 h-10 rounded-xl bg-green-500/20 flex items-center justify-center shrink-0">
                  {isImage ? (
                    <ImageIcon className="text-green-500" size={20} />
                  ) : (
                    <FileText className="text-green-500" size={20} />
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-xs text-white font-bold truncate">
                    {fileName}
                  </p>
                  <p className="text-[10px] text-green-500 font-bold flex items-center gap-1">
                    <CheckCircle2 size={12} /> Uploaded Successfully
                  </p>
                </div>
              </button>
              {canPreview && (
                <button
                  type="button"
                  onClick={openPreview}
                  aria-label="Preview file"
                  title="Preview"
                  className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-all relative z-20 shrink-0"
                >
                  <Eye size={16} />
                </button>
              )}
              <button
                type="button"
                aria-label="Remove file"
                onClick={(e) => {
                  e.preventDefault();
                  reset();
                }}
                className="p-1.5 rounded-lg bg-white/5 hover:bg-white/10 text-white/40 hover:text-white transition-all relative z-20 shrink-0"
              >
                <X size={16} />
              </button>
            </div>
          </>
        )}

        {status === "error" && (
          <>
            <p className="text-xs text-red-500 font-bold mb-2">Upload Failed</p>
            <button
              onClick={(e) => {
                e.preventDefault();
                reset();
              }}
              className="text-[10px] text-white/40 hover:text-white underline"
            >
              Try Again
            </button>
          </>
        )}
      </div>

      {previewUrl && file && (
        <FilePreviewModal
          url={previewUrl}
          name={file.name}
          type={file.type}
          label={label}
          onClose={closePreview}
        />
      )}
    </div>
  );
}
