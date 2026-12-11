"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { StatusBadge } from "./StatusBadge";
import type { UiBounty } from "@/hooks/useBounties";
import { useBountyMetadata } from "@/hooks/useBountyMetadata";
import { applicationWindowState } from "@/lib/applicationWindow";
import { formatDeadline, formatReward } from "@/lib/format";
import { useTokenMetadata } from "@/hooks/useTokenMetadata";

const rowClass =
  "bounty-row group block border-b border-white/[0.07] bg-transparent px-5 py-5 transition last:border-b-0 hover:bg-white/[0.025] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-mint/70";

export function BountyCard({ bounty }: { bounty: UiBounty }) {
  const [now, setNow] = useState<bigint>(0n);
  const token=useTokenMetadata(bounty.token);

  const metadataQuery = useBountyMetadata(bounty.metadataURI || undefined);
  const isMetaLoading = metadataQuery.isPending && Boolean(bounty.metadataURI);
  const meta = metadataQuery.data;
  const title = meta?.title?.trim() || `Task #${bounty.id}`;
  const description =
    meta?.description?.trim() ||
    (bounty.metadataURI ? `Metadata: ${bounty.metadataURI}` : "No description provided.");
  const category =
    meta?.category?.trim() || (bounty.requiresApproval ? "Invite-only" : "Open call");

  const isActive = bounty.statusLabel === "Open" || bounty.statusLabel === "Claimed";
  const remaining = isActive && bounty.submissionDeadline > now
    ? bounty.submissionDeadline - now
    : 0n;
  const isUrgent = remaining > 0n && remaining < 86400n;
  const isWarning = remaining > 0n && remaining < 259200n && !isUrgent;

  const windowState = applicationWindowState({
    deadline: bounty.applicationDeadline,
    closedAt: bounty.applicationClosedAt,
    status: bounty.statusLabel,
    now
  });

  useEffect(() => {
    const updateNow = () => setNow(BigInt(Math.floor(Date.now() / 1000)));
    updateNow();
    const intervalId = window.setInterval(updateNow, 30_000);
    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <Link
      href={`/bounties/${bounty.id}`}
      className={rowClass}
      aria-label={`Open task: ${title}`}
    >
      <div className="grid min-w-0 gap-5 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center">
        <div className="min-w-0">
        <div className="mb-2 flex flex-wrap items-center gap-2">
          <StatusBadge status={bounty.statusLabel} />
          <span className="text-xs font-semibold uppercase tracking-normal text-violet">
            {category}
          </span>
          <span className="font-mono text-xs text-ash">#{bounty.id}</span>
        </div>
        {isMetaLoading ? (
          <div className="mt-1 space-y-2">
            <div className="h-5 w-2/3 animate-pulse rounded bg-white/10" />
            <div className="h-4 w-full animate-pulse rounded bg-white/[0.07]" />
          </div>
        ) : (
          <>
            <h3 className="text-lg font-semibold text-white transition-colors group-hover:text-mint">
              {title}
            </h3>
            <p className="mt-1 line-clamp-2 max-w-2xl text-sm leading-6 text-ash">{description}</p>
          </>
        )}
        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-2 text-sm text-ash">
          <span className={`inline-flex items-center gap-2 ${isUrgent ? "text-magenta" : isWarning ? "text-amber" : ""}`}>
            <span className="text-xs font-semibold uppercase tracking-[0.1em] text-ash">Due</span>
            <span className="font-mono tabular-nums">{formatDeadline(bounty.submissionDeadline)}</span>
          </span>
          {bounty.interestCount !== undefined ? (
            <span><span className="font-mono">{bounty.interestCount}</span> interested builders</span>
          ) : null}
          {bounty.applicationDeadline ? (
            <span className={`font-mono ${windowState.isOpen ? "text-mint" : "text-ash"}`}>{windowState.label}</span>
          ) : null}
        </div>
        </div>
        <div className="flex items-center justify-between gap-4 border-t border-white/[0.06] pt-4 sm:block sm:min-w-[8.5rem] sm:border-l sm:border-t-0 sm:pl-5 sm:pt-0 sm:text-right">
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.14em] text-ash">Reward</p>
            <p className="mt-1 font-mono text-lg font-semibold tabular-nums text-white">{token.isLoading?"Resolving…":formatReward(bounty.amount, bounty.token, token.decimals, token.symbol)}</p>
          </div>
          <span className="mt-2 text-sm font-semibold text-ash transition group-hover:text-mint">View task</span>
        </div>
      </div>
    </Link>
  );
}
