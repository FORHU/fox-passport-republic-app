"use client";

import { useEffect, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/**
 * Keyboard focus for a dialog that is mounted only while it is open: focus
 * moves to the dialog, Tab stays inside it, and focus goes back to where it
 * was when the dialog closes.
 *
 * The dialog needs `tabIndex={-1}` and a name (`aria-labelledby`), which a
 * screen reader reads out when focus lands on it.
 */
export function useDialogFocus(
  ref: RefObject<HTMLElement | null>,
  open: boolean = true,
) {
  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;

    const before = document.activeElement as HTMLElement | null;
    // A field the dialog focused itself (`autoFocus`) keeps the focus.
    if (!dialog.contains(before)) dialog.focus({ preventScroll: true });

    const keepInside = (event: KeyboardEvent) => {
      if (event.key !== "Tab") return;
      const items = [
        ...dialog.querySelectorAll<HTMLElement>(FOCUSABLE),
      ].filter((el) => getComputedStyle(el).visibility !== "hidden");
      if (items.length === 0) {
        event.preventDefault();
        dialog.focus();
        return;
      }
      const at = document.activeElement;
      const outside = !dialog.contains(at);
      const first = items[0];
      const last = items[items.length - 1];
      if (event.shiftKey && (outside || at === first || at === dialog)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && (outside || at === last)) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", keepInside);
    return () => {
      document.removeEventListener("keydown", keepInside);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [ref, open]);
}
