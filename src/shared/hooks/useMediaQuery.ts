import { useCallback, useSyncExternalStore } from "react";

/** Whether the screen matches `query`; null on the server, where it's unknown. */
export function useMediaQuery(query: string): boolean | null {
  const subscribe = useCallback(
    (onChange: () => void) => {
      const media = window.matchMedia?.(query);
      media?.addEventListener("change", onChange);
      return () => media?.removeEventListener("change", onChange);
    },
    [query],
  );
  return useSyncExternalStore<boolean | null>(
    subscribe,
    () => window.matchMedia?.(query)?.matches ?? null,
    () => null,
  );
}
