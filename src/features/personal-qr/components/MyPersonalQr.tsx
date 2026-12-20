"use client";

import QRCode from "react-qr-code";
import { useQuery } from "@tanstack/react-query";
import { fetchMyPersonalQr } from "@/features/personal-qr/api/myPersonalCode";

/**
 * The signed-in citizen's own QR, which the door scans (api#605). Read again
 * each time it is shown: replacing it in the app stops the old one at once.
 */
export function MyPersonalQr({ userId }: { userId: string }) {
  const { data, isPending, isError, refetch } = useQuery({
    queryKey: ["personal-code", "me", userId],
    queryFn: fetchMyPersonalQr,
    refetchOnMount: "always",
  });

  if (isPending) {
    return (
      <div
        role="status"
        aria-label="Loading your QR"
        className="h-48 w-48 animate-pulse rounded-2xl bg-white/6 motion-reduce:animate-none"
      />
    );
  }
  if (isError && !data) {
    return (
      <div role="alert" className="max-w-48 text-sm text-white/75">
        <p>Couldn&apos;t load your QR.</p>
        <button
          type="button"
          onClick={() => refetch()}
          className="inline-flex min-h-11 items-center font-bold text-white underline underline-offset-4"
        >
          Try again
        </button>
      </div>
    );
  }
  // Black on white in both themes, with a margin: a scanner needs both.
  return (
    <div
      role="img"
      aria-label="Your personal QR"
      className="w-fit rounded-2xl p-4"
      style={{ backgroundColor: "#ffffff" }}
    >
      <QRCode value={data} size={160} bgColor="#ffffff" fgColor="#000000" />
    </div>
  );
}
