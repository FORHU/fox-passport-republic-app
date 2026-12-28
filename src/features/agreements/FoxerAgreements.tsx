"use client";

import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import { fetchMyAgreements } from "@/shared/api/agreements";
import { STATUS, dateLabel, roleName } from "@/shared/components/agreements/agreementLabels";

export function FoxerAgreements() {
  const query = useQuery({ queryKey: ["my-agreements"], queryFn: fetchMyAgreements });
  return <main className="mx-auto max-w-4xl px-4 py-8 space-y-5">
    <h1 className="text-2xl font-display font-bold text-white">My FoxPassport agreements</h1>
    {query.isLoading ? <p role="status" className="text-white/60">Loading agreements...</p> : query.isError ? <p role="alert" className="text-red-300">We couldn&apos;t load your agreements. <button onClick={() => void query.refetch()} className="underline">Try again</button></p> : query.data?.length ? <ul className="space-y-3">{query.data.map((a) => <li key={a.id} className="glass-card rounded-2xl border border-white/5 p-5"><Link className="text-white font-bold hover:text-accent" href={`/user/agreements/${encodeURIComponent(a.id)}`}>{roleName(a.role)} agreement</Link><p className="mt-2 text-sm text-white/60">{STATUS[a.status].label} · starts {dateLabel(a.effectiveAt)}{a.signBy && ` · respond by ${dateLabel(a.signBy)}`}</p></li>)}</ul> : <p className="text-white/60">No agreements have been sent to you.</p>}
  </main>;
}
