"use client";

import { useImperativeHandle, useRef, type ComponentProps } from "react";
import { useDialogFocus } from "@/shared/hooks/useDialogFocus";

interface DialogPanelProps extends ComponentProps<"div"> {
  /** What a screen reader calls the dialog, unless `aria-label(ledby)` does. */
  label?: string;
  /** Leave out while a request is running, or when a choice is required. */
  onEscape?: () => void;
}

/**
 * The box of a pop-up. Mount it only while the pop-up is open: it says it is
 * a dialog, takes the keyboard focus, keeps it, and gives it back.
 */
export function DialogPanel({
  label,
  onEscape,
  ref,
  className = "",
  ...props
}: DialogPanelProps) {
  const panel = useRef<HTMLDivElement>(null);
  useImperativeHandle(ref, () => panel.current as HTMLDivElement);
  useDialogFocus(panel, true, onEscape);
  return (
    <div
      ref={panel}
      role="dialog"
      aria-modal="true"
      aria-label={label}
      tabIndex={-1}
      className={`${className} focus:outline-none`}
      {...props}
    />
  );
}
