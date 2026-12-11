"use client";
import { AppSelect } from "@/components/ui/app-select";

import { useMemo, useState } from "react";
import { parseEther } from "viem";
import { useBounties } from "@/hooks/useBounties";
import { STATUS_LABELS, type BountyStatus } from "@/lib/contract";
import { isEth } from "@/lib/format";
import { BountyCard } from "./BountyCard";

type PaymentFilter = "any" | "eth" | "erc20";
type SortOption = "newest" | "reward" | "deadline";

const inputClass =
  "h-11 w-full rounded-xl border border-white/10 bg-white/[0.035] px-3 text-sm text-white outline-none transition placeholder:text-ash/60 focus:border-mint/50 focus:bg-white/[0.055]";

export function BountyBrowser({ initialSearch = "" }: { initialSearch?: string }) {
  const { bounties, error, isLoading, truncated, totalCount } = useBounties();
  const [status, setStatus] = useState<BountyStatus | "All">("All");
  const [search, setSearch] = useState(initialSearch);
  const [payment, setPayment] = useState<PaymentFilter>("any");
  const [minimum, setMinimum] = useState("");
  const [sortBy, setSortBy] = useState<SortOption>("newest");
  const [paging,setPaging]=useState({key:"",page:1});

  const minimumWei = useMemo(() => {
    if (!minimum.trim()) return { value: null, error: null };
    try {
      return { value: parseEther(minimum.trim()), error: null };
    } catch {
      return { value: null, error: "Enter a valid minimum reward." };
    }
  }, [minimum]);

  const filtered = useMemo(() => {
    const needle = search.trim().toLowerCase();
    return bounties
      .filter((bounty) => {
        if (status !== "All" && bounty.statusLabel !== status) return false;
        if (payment === "eth" && !isEth(bounty.token)) return false;
        if (payment === "erc20" && isEth(bounty.token)) return false;
        if (minimumWei.value !== null && bounty.amount < minimumWei.value) return false;
        if (!needle) return true;

        const decodedMetadata = decodeURIComponentSafe(bounty.metadataURI);
        const searchable = `${bounty.id} ${bounty.statusLabel} ${bounty.poster} ${decodedMetadata}`.toLowerCase();
        return searchable.includes(needle);
      })
      .sort((a, b) => {
        if (sortBy === "reward") return a.amount === b.amount ? 0 : a.amount > b.amount ? -1 : 1;
        if (sortBy === "deadline") return Number(a.submissionDeadline - b.submissionDeadline);
        return b.id - a.id;
      });
  }, [bounties, minimumWei.value, payment, search, sortBy, status]);

  const hasFilters = status !== "All" || payment !== "any" || minimum !== "" || search !== "" || sortBy !== "newest";
  const pagingKey=JSON.stringify([status,payment,minimum,search,sortBy]);
  const totalPages=Math.max(1,Math.ceil(filtered.length/12));
  const page=paging.key===pagingKey?Math.min(paging.page,totalPages):1;
  const activeFilterCount = Number(status !== "All") + Number(payment !== "any") + Number(minimum !== "") + Number(search !== "");

  function resetFilters() {
    setStatus("All");
    setSearch("");
    setPayment("any");
    setMinimum("");
    setSortBy("newest");
  }

  function renderFilterFields() {
    return (
      <>
        <label className="relative mt-4 block">
          <input
            className={inputClass}
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Title, skill, or ID"
            aria-label="Search tasks"
          />
        </label>

        <FilterGroup label="Status">
          <AppSelect aria-label="Status" className={inputClass} value={status} onValueChange={(value) => setStatus(value as BountyStatus | "All")}>
            <option value="All">All statuses</option>
            {STATUS_LABELS.map((label) => <option key={label} value={label}>{label}</option>)}
          </AppSelect>
        </FilterGroup>

        <FilterGroup label="Payment">
          <AppSelect aria-label="Payment" className={inputClass} value={payment} onValueChange={(value) => setPayment(value as PaymentFilter)}>
            <option value="any">Any asset</option>
            <option value="eth">Native ETH</option>
            <option value="erc20">ERC-20 token</option>
          </AppSelect>
        </FilterGroup>

        <FilterGroup label="Minimum reward">
          <input
            className={`${inputClass} font-mono`}
            value={minimum}
            onChange={(event) => setMinimum(event.target.value)}
            placeholder="0.10 ETH"
            inputMode="decimal"
            aria-label="Minimum reward in ETH"
            aria-invalid={minimumWei.error ? true : undefined}
            aria-describedby={minimumWei.error ? "minimum-reward-error" : undefined}
          />
          {minimumWei.error ? (
            <p className="mt-2 text-sm text-magenta" id="minimum-reward-error" role="alert">
              {minimumWei.error}
            </p>
          ) : null}
        </FilterGroup>

        <FilterGroup label="Sort by">
          <AppSelect aria-label="Sort by" className={inputClass} value={sortBy} onValueChange={(value) => setSortBy(value as SortOption)}>
            <option value="newest">Newest first</option>
            <option value="reward">Highest reward</option>
            <option value="deadline">Deadline soonest</option>
          </AppSelect>
        </FilterGroup>

        <div className="mt-5 border-t border-white/[0.08] pt-4 text-sm leading-5 text-ash">
          Showing <span className="font-mono font-semibold text-white">{filtered.length}</span> of <span className="font-mono">{bounties.length}</span> tasks
          {truncated ? (
            <span className="mt-1 block text-xs text-amber">
              Newest {bounties.length} of {totalCount} on-chain tasks loaded.
            </span>
          ) : null}
        </div>
      </>
    );
  }

  if (isLoading) {
    return <BrowserState title="Loading funded work…" body="Reading the latest tasks from the network." />;
  }

  if (error) {
    return <BrowserState title="The marketplace could not load" body={error.message} tone="error" />;
  }

  return (
    <div className="market-browser grid gap-4">
      <details className="market-mobile-filters surface-card rounded-2xl p-4 lg:hidden">
        <summary className="flex cursor-pointer list-none items-center justify-between text-sm font-semibold text-white">
          Refine tasks
          <span className="market-filter-chevron" aria-hidden="true" />
        </summary>
        {renderFilterFields()}
        <button className="mt-4 text-sm font-semibold text-mint disabled:text-ash/50" type="button" onClick={resetFilters} disabled={!hasFilters}>
          Clear all filters
        </button>
      </details>

      <div className="market-layout grid gap-5 lg:grid-cols-[17rem_minmax(0,1fr)] lg:items-start">
      <aside className="market-filters surface-card hidden rounded-2xl p-4 lg:sticky lg:top-[88px] lg:block" aria-label="Task filters">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-white">Refine results</p>
          <button className="text-sm font-semibold text-ash transition hover:text-white disabled:text-ash/40" type="button" onClick={resetFilters} disabled={!hasFilters}>
            Clear all
          </button>
        </div>
        {renderFilterFields()}
      </aside>

      <section className="surface-card overflow-hidden rounded-2xl" aria-labelledby="results-title">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-5 py-4">
          <div>
            <h2 id="results-title" className="text-base font-semibold text-white">Funded tasks</h2>
            <p className="mt-1 text-sm text-ash">Compare scope, reward, and time remaining.</p>
          </div>
        </div>

        {activeFilterCount > 0 ? (
          <div className="flex flex-wrap gap-2 border-b border-white/[0.07] px-5 py-3" aria-label="Active filters">
            {search ? <button className="rounded-full border border-blue/20 bg-blue/[0.06] px-3 py-1 text-sm text-blue" type="button" onClick={() => setSearch("")}>Search: {search}</button> : null}
            {status !== "All" ? <button className="rounded-full border border-blue/20 bg-blue/[0.06] px-3 py-1 text-sm text-blue" type="button" onClick={() => setStatus("All")}>Status: {status}</button> : null}
            {payment !== "any" ? <button className="rounded-full border border-blue/20 bg-blue/[0.06] px-3 py-1 text-sm text-blue" type="button" onClick={() => setPayment("any")}>Payment: {payment === "eth" ? "ETH" : "ERC-20"}</button> : null}
            {minimum ? <button className="rounded-full border border-blue/20 bg-blue/[0.06] px-3 py-1 text-sm text-blue" type="button" onClick={() => setMinimum("")}>Minimum: {minimum} ETH</button> : null}
          </div>
        ) : null}

        {filtered.length > 0 ? filtered.slice((page-1)*12,page*12).map((bounty) => (
          <BountyCard bounty={bounty} key={bounty.id} />
        )) : (
          <div className="grid place-items-center px-6 py-16 text-center">
            <p className="mt-4 font-semibold text-white">No matching tasks</p>
            <p className="mt-1 max-w-sm text-sm leading-6 text-ash">Try a broader search or clear the filters to see every funded opportunity.</p>
            <button className="mt-4 inline-flex text-sm font-semibold text-mint" type="button" onClick={resetFilters}>
              Reset filters
            </button>
          </div>
        )}
        {totalPages>1&&<nav aria-label="Task results pages" className="flex justify-between items-center gap-4 p-5 border-t border-white/10"><button className="work-button secondary" disabled={page===1} onClick={()=>setPaging({key:pagingKey,page:page-1})}>Previous</button><span className="font-mono text-xs">Page {page} of {totalPages}</span><button className="work-button secondary" disabled={page===totalPages} onClick={()=>setPaging({key:pagingKey,page:page+1})}>Next</button></nav>}
      </section>
      </div>
    </div>
  );
}

function FilterGroup({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="mt-4">
      <p className="mb-2 text-xs font-semibold uppercase tracking-[0.12em] text-ash">{label}</p>
      {children}
    </div>
  );
}

function BrowserState({ title, body, tone = "default" }: { title: string; body: string; tone?: "default" | "error" }) {
  return (
    <div className={`surface-card rounded-2xl px-6 py-14 text-center ${tone === "error" ? "border-magenta/30" : ""}`}>
      <p className="font-semibold text-white">{title}</p>
      <p className={`mx-auto mt-2 max-w-lg text-sm leading-6 ${tone === "error" ? "text-magenta" : "text-ash"}`}>{body}</p>
    </div>
  );
}

function decodeURIComponentSafe(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
