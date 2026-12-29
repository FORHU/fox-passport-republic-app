"use client";

import { useEffect, useEffectEvent, useState, type RefObject } from "react";

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), iframe, [tabindex]:not([tabindex="-1"])';

/** The open dialogs, the one on top last. Only that one handles the keys. */
const openDialogs: HTMLElement[] = [];

/**
 * Keyboard focus for a dialog that is mounted only while it is open: focus
 * moves to the dialog, Tab stays inside it, and focus goes back to where it
 * was when the dialog closes. Escape calls [onEscape], if there is one. With
 * a dialog on top of another, only the top one reacts.
 *
 * The dialog needs `tabIndex={-1}` and a name (`aria-label` or
 * `aria-labelledby`), which a screen reader reads out when focus lands on it.
 */
export function useDialogFocus(
  ref: RefObject<HTMLElement | null>,
  open: boolean = true,
  onEscape?: () => void,
) {
  // Read before a field with `autoFocus` takes the focus.
  const [atMount] = useState(() =>
    typeof document === "undefined"
      ? null
      : (document.activeElement as HTMLElement | null),
  );
  const escape = useEffectEvent(() => onEscape?.());

  useEffect(() => {
    const dialog = ref.current;
    if (!open || !dialog) return;

    const active = document.activeElement as HTMLElement | null;
    const inside = dialog.contains(active);
    const before = inside ? atMount : active;
    // A field the dialog focused itself (`autoFocus`) keeps the focus.
    if (!inside) dialog.focus({ preventScroll: true });
    openDialogs.push(dialog);

    const onKeyDown = (event: KeyboardEvent) => {
      if (openDialogs[openDialogs.length - 1] !== dialog) return;
      // A menu or a dialog of another kind (Radix) on top handles its own keys.
      const layer = document.activeElement?.closest(
        '[role="dialog"], [role="alertdialog"], [role="menu"]',
      );
      if (layer && !layer.contains(dialog) && !dialog.contains(layer)) return;
      if (event.key === "Escape" && !event.defaultPrevented) {
        // Marks it as handled, so the dialog below stays open.
        event.preventDefault();
        escape();
        return;
      }
      if (event.key !== "Tab") return;
      const items = [...dialog.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
        (el) => getComputedStyle(el).visibility !== "hidden",
      );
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

    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("keydown", onKeyDown);
      openDialogs.splice(openDialogs.indexOf(dialog), 1);
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, [ref, open, atMount]);
}
