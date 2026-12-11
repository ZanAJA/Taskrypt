"use client";
import { AppSelect } from "@/components/ui/app-select";
import { useState, type FormEvent } from "react";
import { useQuery } from "@tanstack/react-query";
import { useToast } from "./Toast";
type Feed = {
    configured: boolean;
    from?: string;
    to?: string;
    next: string | null;
    events: {
        name: string;
        hash: string;
        block: string;
        index: number;
        confirmations: string;
    }[];
};
export function NetworkTools() {
    const [before, setBefore] = useState("");
    const [filter, setFilter] = useState("All");
    const [result, setResult] = useState<Record<string, string> | null>(null);
    const [busy, setBusy] = useState(false);
    const { addToast } = useToast();
    const feed = useQuery<Feed>({ queryKey: ["network", before], queryFn: async () => { const r = await fetch(`/api/network${before ? `?before=${before}` : ""}`); if (!r.ok)
            throw new Error("Network feed unavailable. Try again shortly."); return r.json(); }, refetchInterval: before ? false : 30000 });
    async function lookup(e: FormEvent<HTMLFormElement>) { e.preventDefault(); setBusy(true); setResult(null); try {
        const params = new URLSearchParams();
        for (const [k, v] of new FormData(e.currentTarget))
            if (typeof v === "string" && v.trim())
                params.set(k, v.trim());
        const r = await fetch(`/api/network?${params}`);
        const data = await r.json();
        if (!r.ok)
            throw new Error(data.error);
        setResult(data);
    }
    catch (error) {
        addToast(error instanceof Error ? error.message : "Lookup unavailable.", "error");
    }
    finally {
        setBusy(false);
    } }
    async function switchNetwork() { try {
        if (!window.ethereum)
            throw new Error("No wallet found. Install a wallet to switch networks.");
        await window.ethereum.request({ method: "wallet_switchEthereumChain", params: [{ chainId: "0x14a34" }] });
        addToast("Wallet switched to Base Sepolia.", "success");
    }
    catch (error) {
        addToast(error instanceof Error ? error.message : "Add Base Sepolia in your wallet settings first.", "error");
    } }
    return <><section className="work-panel mt-8"><div className="work-heading"><div><span className="work-eyebrow">VERIFIABLE ACTIVITY</span><h2 className="mt-3">Follow the funds.</h2></div><label className="text-sm text-ash">Event type <AppSelect className="bg-paper p-2 ml-2 rounded" value={filter} onValueChange={value => setFilter(value)}>{["All", "BountyCreated", "BountyPaid", "WorkSubmitted", "DisputeRaised", "DisputeResolved"].map(f => <option key={f}>{f}</option>)}</AppSelect></label></div>{feed.isPending ? <p>Reading confirmed contract events…</p> : feed.error ? <p role="alert">{feed.error.message} <button onClick={() => feed.refetch()}>Retry</button></p> : !feed.data?.configured ? <div className="work-empty"><h3>Waiting for a contract connection.</h3><p>No live contract address is configured. We won’t present sample transactions as real activity.</p></div> : <><p className="font-mono text-xs">Base Sepolia · Blocks {feed.data.from}–{feed.data.to} · latest view refreshes every 30s</p>{feed.data.events.filter(e => filter === "All" || e.name === filter).map(e => <article key={`${e.hash}:${e.index}`} className="work-entry"><strong>{e.name.replace(/Bounty/g, "Task").replace(/([a-z])([A-Z])/g, "$1 $2")}</strong><p className="font-mono text-xs break-all">{e.hash}</p><small>{e.confirmations} confirmations · Block {e.block}</small><p><a href={`https://sepolia.basescan.org/tx/${e.hash}`} target="_blank" rel="noreferrer">View transaction</a></p></article>)}{!feed.data.events.length && <p className="work-empty">No contract events in this block range.</p>}<div className="flex gap-3 mt-5"><button className="work-button secondary" onClick={() => setBefore("")}>Latest</button>{feed.data.next && <button className="work-button secondary" onClick={() => setBefore(feed.data!.next!)}>Older blocks</button>}</div></>}</section><div className="work-columns mt-6"><section className="work-panel"><h2>Transaction inspector</h2><p>Check confirmation status and actual network fees. Pending transactions must be recovered through your wallet.</p><form onSubmit={lookup} className="work-form"><label>Transaction hash<input name="hash" required pattern="0x[0-9a-fA-F]{64}" placeholder="0x…"/></label><button className="work-button" disabled={busy}>Inspect transaction</button></form></section><section className="work-panel"><h2>Know what you’re signing.</h2><p>Read balances and token details before funding a task. Never approve more than the intended reward.</p><form onSubmit={lookup} className="work-form"><label>Wallet address<input name="address" required pattern="0x[0-9a-fA-F]{40}"/></label><label>Token contract (leave blank for ETH)<input name="token" pattern="0x[0-9a-fA-F]{40}"/></label><button className="work-button" disabled={busy}>Read balance</button></form><button className="work-button secondary" onClick={switchNetwork}>Switch wallet to Base Sepolia</button></section></div>{result && <section className="work-panel mt-6" aria-live="polite"><h2>Network result</h2><dl>{Object.entries(result).map(([k, v]) => <div className="work-entry flex flex-wrap justify-between gap-3" key={k}><dt>{k}</dt><dd className="font-mono break-all">{v}</dd></div>)}</dl></section>}</>;
}
