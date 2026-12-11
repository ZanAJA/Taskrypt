"use client";

import { useEffect, useMemo, useState } from "react";
import { useParams } from "next/navigation";
import Link from "next/link";
import { AuroraBackground } from "@/components/AuroraBackground";
import { StatusBadge } from "@/components/StatusBadge";
import { StatusFlow } from "@/components/StatusFlow";
import { BountyActions } from "@/components/BountyActions";
import { EscrowTimeline } from "@/components/EscrowTimeline";
import { useBounty } from "@/hooks/useBounties";
import { useBountyMetadata } from "@/hooks/useBountyMetadata";
import { applicationWindowState } from "@/lib/applicationWindow";
import { formatDeadline, formatReward, shortAddress } from "@/lib/format";
import { CopyChip } from "@/components/CopyChip";
import { SiteFooter } from "@/components/SiteFooter";
import { hasContractAddress } from "@/lib/contract";
import { useTokenMetadata } from "@/hooks/useTokenMetadata";
import { readSubmissionReference } from "@/lib/chain-activity";

export function BountyDetailClient() {
  const [now, setNow] = useState<bigint>(0n);
  const params = useParams<{ id: string }>();
  const id = Number(params?.id);
  const valid = Number.isFinite(id) && id >= 0;
  const { bounty, isPending, error, refetch } = useBounty(valid ? id : undefined);
  const meta = useBountyMetadata(bounty?.metadataURI || undefined);
  const token=useTokenMetadata(bounty?.token??"0x0000000000000000000000000000000000000000");
  const deliveryReference=useMemo(()=>!bounty||bounty.submissionHash==="0x0000000000000000000000000000000000000000000000000000000000000000"?null:readSubmissionReference(bounty.id,bounty.submissionHash)?.reference||null,[bounty]);
  const windowState = bounty
    ? applicationWindowState({
        deadline: bounty.applicationDeadline,
        closedAt: bounty.applicationClosedAt,
        status: bounty.statusLabel,
        now
      })
    : undefined;

  useEffect(() => {
    const updateNow = () => setNow(BigInt(Math.floor(Date.now() / 1000)));
    updateNow();
    const intervalId = window.setInterval(updateNow, 30_000);

    return () => window.clearInterval(intervalId);
  }, []);

  return (
    <main className="aurora-shell min-h-screen bg-paper pt-[68px] text-ink">
      <AuroraBackground />

      <section className="relative z-10 mx-auto max-w-5xl px-5 pb-16 pt-10 md:pt-12">
        <Link
          href="/bounties"
          className="mb-6 inline-flex items-center gap-1.5 text-sm text-ash transition-colors hover:text-white"
        >
          Back to all tasks
        </Link>
        {!valid ? (
          <Notice tone="warn">Invalid task ID.</Notice>
        ) : isPending ? (
          <Notice>Loading task…</Notice>
        ) : error ? (
          <Notice tone="error">{error.message}</Notice>
        ) : !bounty ? (
          <Notice tone="warn">Task not found.</Notice>
        ) : (
          <div className="grid gap-6">
            <div className="aurora-panel anim-rise rounded-xl p-5 md:p-7">
              <StatusFlow status={bounty.statusLabel} />
              <div className="mb-3 flex flex-wrap items-center gap-3">
                <StatusBadge status={bounty.statusLabel} />
                <span className="text-xs font-semibold uppercase tracking-normal text-violet">
                  {bounty.requiresApproval ? "Invite-only" : "Open call"}
                </span>
                <span className="font-mono text-xs text-ash">#{bounty.id}</span>
              </div>
              <h2 className="chromatic text-3xl font-semibold text-white md:text-4xl">
                {meta.data?.title?.trim() || `Task #${bounty.id}`}
              </h2>
                <p className="mt-3 text-sm leading-6 text-ash">
                {meta.data?.description?.trim() ||
                  (meta.isError
                    ? "The metadata for this task could not be fetched from the gateway. The escrow terms below still come straight from the contract."
                    : "No description supplied — the metadata URI may not resolve, or the task did not include one.")}
              </p>
              {meta.isError ? (
                <button
                  type="button"
                  className="work-button secondary mt-3"
                  onClick={() => void meta.refetch()}
                >
                  Retry metadata
                </button>
              ) : null}

              <div className="mt-6 grid gap-3 text-sm text-ash md:grid-cols-2">
                <Info label="Reward">
                  <span className="font-mono tabular-nums">{token.isLoading?"Resolving…":formatReward(bounty.amount, bounty.token, token.decimals, token.symbol)}</span>
                  {token.isError ? (
                    <span className="mt-1 block text-xs font-normal text-amber">
                      Token details could not be read — shown assuming 18 decimals.
                    </span>
                  ) : null}
                </Info>
                <Info label="Submission deadline">
                  <span className="font-mono tabular-nums">{formatDeadline(bounty.submissionDeadline)}</span>
                </Info>
                {bounty.interestCount !== undefined ? (
                  <Info label="Interested builders">
                    <span className="font-mono">{bounty.interestCount}</span>
                  </Info>
                ) : null}
                {bounty.applicationDeadline && windowState ? (
                  <Info label="Interest timer">
                    <span className="font-mono">{windowState.label}</span>
                  </Info>
                ) : null}
                <Info label="Poster">
                  <AddressChip address={bounty.poster} />
                </Info>
                <Info label="Builder">
                  {bounty.hunter === "0x0000000000000000000000000000000000000000"
                    ? "—"
                    : <AddressChip address={bounty.hunter} />}
                </Info>
                {bounty.reviewDeadline !== 0n ? (
                  <Info label="Review deadline">
                    <span className="font-mono tabular-nums">{formatDeadline(bounty.reviewDeadline)}</span>
                  </Info>
                ) : null}
                {bounty.submissionHash !==
                "0x0000000000000000000000000000000000000000000000000000000000000000" ? (
                  <Info label="Submission hash">
                    <CopyChip
                      value={bounty.submissionHash}
                      display={<code>{shortAddress(bounty.submissionHash, 10, 8)}</code>}
                      className="font-mono text-white"
                    />
                  </Info>
                ) : null}
                {deliveryReference?<Info label="Delivery reference"><CopyChip value={deliveryReference} display={<span className="font-medium text-white">{deliveryReference.length>58?`${deliveryReference.slice(0,55)}…`:deliveryReference}</span>}/></Info>:null}
                {bounty.metadataURI ? (
                  <Info label="Metadata">
                    <CopyChip
                      value={bounty.metadataURI}
                      display={<span className="font-medium text-white">Copy metadata URI</span>}
                    />
                  </Info>
                ) : null}
              </div>

              <EscrowTimeline bounty={bounty} now={now} />
            </div>

            <div className="aurora-panel anim-rise-late rounded-xl p-5 md:p-6">
              <h3 className="mb-4 text-lg font-semibold text-white">Actions</h3>
              {hasContractAddress ? <BountyActions bounty={bounty} onMutated={() => void refetch()} /> : <div className="work-notice"><p>This is a preview task. Applications, messages, saved tasks, and delivery reviews are managed in the shared workspace.</p><Link href={bounty.id<=4?`/workspace/${bounty.id}`:"/workspace"} className="work-button mt-4">Open task workspace</Link></div>}
            </div>
          </div>
        )}
      </section>
      <SiteFooter />
    </main>
  );
}

function AddressChip({ address }: { address: string }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <CopyChip
        value={address}
        display={<span className="font-mono">{shortAddress(address)}</span>}
        className="text-white"
      />
      <a
        href={`https://sepolia.basescan.org/address/${address}`}
        target="_blank"
        rel="noopener noreferrer"
        className="text-ash/40 transition-colors hover:text-mint"
        title="View on BaseScan"
      >
        <span className="text-[10px] font-semibold uppercase tracking-[0.1em]">Explorer</span>
      </a>
    </span>
  );
}

function Info({
  label,
  children
}: {
  label: string;
  children: React.ReactNode;
}) {
  return (
    <div className="rounded bg-white/[0.03] p-3 ring-1 ring-white/5">
      <div className="mb-1 text-xs font-semibold uppercase tracking-wide text-ash">{label}</div>
      <div className="text-sm text-white">{children}</div>
    </div>
  );
}

function Notice({
  children,
  tone = "info"
}: {
  children: React.ReactNode;
  tone?: "info" | "warn" | "error";
}) {
  const classes =
    tone === "error"
      ? "bg-magenta/10 text-magenta ring-magenta/30"
      : tone === "warn"
        ? "bg-amber/10 text-amber ring-amber/30"
        : "bg-white/[0.04] text-ash ring-white/10";
  return <p className={`rounded px-4 py-3 text-sm ring-1 ${classes}`}>{children}</p>;
}
