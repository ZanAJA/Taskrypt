"use client";
import { AppSelect } from "@/components/ui/app-select";

import Link from "next/link";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { formatEther } from "viem";

type IndexedTask = { id: string; metadataURI: string; metadata?:{title?:string;category?:string;description?:string}|null; amount: string; token: string; status: string; submissionDeadline: string; poster: string; applications?:{status:string}[] };
type IndexedPage = { configured: boolean; ready: boolean; tasks: IndexedTask[]; next: string | null; lastIndexedBlock?: string };
function metadata(uri: string): { title?: string; category?: string; description?: string } {
  try { return uri.startsWith("data:application/json,") ? JSON.parse(decodeURIComponent(uri.slice(uri.indexOf(",") + 1))) : {}; } catch { return {}; }
}

export function IndexedMarketplace({ initialSearch = "" }: { initialSearch?: string }) {
  const [search, setSearch] = useState(initialSearch);
  const [status, setStatus] = useState("All");
  const [history, setHistory] = useState<string[]>([""]);
  const before = history[history.length - 1];
  const result = useQuery<IndexedPage>({
    queryKey: ["indexed-tasks", search, status, before],
    queryFn: async () => {
      const params = new URLSearchParams({ search, before });
      if (status !== "All") params.set("status", status);
      const response = await fetch(`/api/indexed-tasks?${params}`);
      const data = await response.json();
      if (!response.ok) throw new Error(data.error);
      return data;
    },
    staleTime: 15000,
  });
  return <section className="work-panel">
    <div className="work-heading"><div><span className="work-eyebrow">INDEXED MARKETPLACE</span><h2 className="mt-3">Find the right scope.</h2></div><span className="font-mono text-xs text-ash">Page {history.length}</span></div>
    <form className="work-form sm:grid-cols-[1fr_180px_auto] sm:items-end" onSubmit={e => { e.preventDefault(); setSearch(String(new FormData(e.currentTarget).get("search") || "")); setHistory([""]); }}>
      <label>Search briefs or wallet addresses<input name="search" defaultValue={initialSearch} placeholder="Development, design, 0x…" /></label>
      <label>Status<AppSelect value={status} onValueChange={value => { setStatus(value); setHistory([""]); }}>{["All", "Open", "Claimed", "Submitted", "Paid", "Disputed", "Resolved", "Refunded"].map(s => <option key={s} value={s}>{s === "Paid" ? "Completed" : s}</option>)}</AppSelect></label>
      <button className="work-button">Search</button>
    </form>
    {result.isPending ? <div className="work-empty" aria-busy="true">Reading indexed tasks…</div> : result.error ? <div className="work-empty"><p role="alert">{result.error.message}</p><button className="work-button secondary mt-4" onClick={() => result.refetch()}>Try again</button></div> : <>
      <p className="font-mono text-xs">{result.data?.ready ? "Synced" : "Indexer catching up"} · Indexed through block {result.data?.lastIndexedBlock || "—"}</p>
      {result.data?.tasks.length ? result.data.tasks.map(task => {
        const info = task.metadata||metadata(task.metadataURI); const native = /^0x0{40}$/i.test(task.token);
        return <Link key={task.id} href={`/bounties/${task.id}`} className="work-task"><div><small>{info.category || "Task"} · #{task.id}</small><h3>{info.title || `Task #${task.id}`}</h3><p>{new Date(Number(task.submissionDeadline) * 1000).toLocaleDateString()} · {task.poster.slice(0, 6)}…{task.poster.slice(-4)}{task.applications?.length?` · ${task.applications.filter(item=>item.status==="Pending").length} applicants`:""}</p></div><div><strong className="font-mono">{native ? `${formatEther(BigInt(task.amount))} ETH` : "Token reward"}</strong><span className="work-status">{task.status === "Paid" ? "Completed" : task.status}</span>{!native && <small>Open task for token details</small>}</div></Link>;
      }) : <div className="work-empty"><h3>No matching briefs.</h3><p>Try another search or a different task status.</p></div>}
      <nav aria-label="Indexed task pages" className="flex justify-between gap-4 mt-6"><button className="work-button secondary" disabled={history.length === 1} onClick={() => setHistory(h => h.slice(0, -1))}>Previous</button><button className="work-button secondary" disabled={!result.data?.next} onClick={() => result.data?.next && setHistory(h => [...h, result.data!.next!])}>Next</button></nav>
    </>}
  </section>;
}
