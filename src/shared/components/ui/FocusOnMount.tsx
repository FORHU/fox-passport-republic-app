"use client";

import { useEffect, useRef } from "react";

/**
 * Text that takes the focus when it appears, so a screen reader reads the
 * result of what was just done. It is not a Tab stop.
 */
export function FocusOnMount({
  className = "",
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    ref.current?.focus({ preventScroll: true });
  }, []);
  return (
    <span
      ref={ref}
      tabIndex={-1}
      className={`focus:outline-none ${className}`}
    >
      {children}
    </span>
  );
}
