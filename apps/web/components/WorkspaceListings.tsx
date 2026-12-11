"use client";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import type { WorkspaceData } from "@/lib/workspace-types";
export function WorkspaceListings({ search = "" }: {
    search?: string;
}) {
    const { data, isPending, error, refetch } = useQuery<WorkspaceData>({ queryKey: ["workspace"], queryFn: async () => { const r = await fetch("/api/workspace"); if (!r.ok)
            throw new Error("Workspace unavailable"); return r.json(); } });
    const tasks = data?.tasks.filter(t => t.id.length > 10 && `${t.title} ${t.category} ${t.description}`.toLowerCase().includes(search.toLowerCase())) || [];
    if (error)
        return <section className="work-panel mb-8"><span className="work-eyebrow">COMMUNITY WORKSPACE</span><h2 className="mt-3">Community briefs are unavailable.</h2><p role="alert">{error.message}. Funded on-chain tasks above are unaffected.</p><button className="work-button secondary mt-4" onClick={() => refetch()}>Try again</button></section>;
    if (isPending || !tasks.length)
        return null;
    return <section className="work-panel mb-8"><span className="work-eyebrow">COMMUNITY WORKSPACE</span><h2 className="mt-3">Fresh briefs, open conversations.</h2><p>Preview tasks posted on this server. Rewards are not funded on-chain.</p><div className="work-list">{tasks.map(t => { const status=t.status === "Paid" ? "Completed" : t.status; return <Link href={`/workspace/${t.id}`} key={t.id} className="work-task"><div><small>{t.category}</small><h3>{t.title}</h3></div><div><strong className="font-mono">{t.reward} {t.asset}</strong><span className="work-status" data-status={status}>{status}</span></div></Link>; })}</div></section>;
}
