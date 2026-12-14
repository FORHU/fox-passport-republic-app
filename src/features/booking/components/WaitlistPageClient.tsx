"use client";

import React from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import WaitlistButton from "./WaitlistButton";

export default function WaitlistPageClient() {
  const templateId = useSearchParams().get("templateId");
  return (
    <main className="mx-auto max-w-lg space-y-5 px-5 pt-32 pb-24">
      <h1 className="text-3xl font-display font-bold">Waitlist</h1>
      {templateId ? (
        <Link
          href={`/booking/config?templateId=${encodeURIComponent(templateId)}`}
          className="block text-accent underline"
        >
          View package and check availability
        </Link>
      ) : (
        <p className="text-text-muted">
          Open a full package to join its waitlist or check your membership. You
          can manage one package at a time.
        </p>
      )}
      {templateId && (
        <WaitlistButton key={templateId} templateId={templateId} />
      )}
      <Link
        className="inline-block font-semibold text-accent underline"
        href="/packages"
      >
        Browse packages
      </Link>
    </main>
  );
}
