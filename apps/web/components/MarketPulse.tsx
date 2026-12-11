"use client";

import { useMemo } from "react";
import { formatEther } from "viem";
import { useBounties } from "@/hooks/useBounties";
import { STATUS_LABELS, type BountyStatus } from "@/lib/contract";
import { isEth } from "@/lib/format";
import { readTitle } from "@/lib/bounty-metadata";
import { CountUp } from "./CountUp";

/** Statuses where the reward is still locked in escrow. */
const ACTIVE_STATUSES: readonly BountyStatus[] = ["Open", "Claimed", "Submitted", "Disputed"];

const STATUS_TONE: Record<BountyStatus, string> = {
  Open: "var(--mint)",
  Claimed: "var(--category-ice)",
  Submitted: "var(--category-pink)",
  Disputed: "var(--amber)",
  Paid: "#3fbf95",
  Resolved: "var(--ash)",
  Refunded: "var(--magenta)"
};

export function MarketPulse() {
  const { bounties, isLoading, error } = useBounties();

  const summary = useMemo(() => {
    const counts = new Map<BountyStatus, number>();
    let escrowedWei = 0n;
    let tokenTasks = 0;

    for (const bounty of bounties) {
      counts.set(bounty.statusLabel, (counts.get(bounty.statusLabel) ?? 0) + 1);
      if (!isEth(bounty.token)) {
        tokenTasks += 1;
        continue;
      }
      if (ACTIVE_STATUSES.includes(bounty.statusLabel)) escrowedWei += bounty.amount;
    }

    const ladder = bounties
      .filter((bounty) => isEth(bounty.token) && ACTIVE_STATUSES.includes(bounty.statusLabel))
      .sort((a, b) => (a.amount === b.amount ? 0 : a.amount > b.amount ? -1 : 1))
      .slice(0, 5)
      .map((bounty) => ({
        id: bounty.id,
        title: readTitle(bounty.metadataURI, bounty.id),
        status: bounty.statusLabel,
        eth: Number(formatEther(bounty.amount))
      }));

    return {
      escrowedEth: Number(formatEther(escrowedWei)),
      tokenTasks,
      total: bounties.length,
      counts,
      ladder,
      peak: ladder[0]?.eth ?? 0
    };
  }, [bounties]);

  if (error || (!isLoading && summary.total === 0)) return null;

  const segments = STATUS_LABELS.filter((label) => (summary.counts.get(label) ?? 0) > 0).map(
    (label) => ({
      label,
      count: summary.counts.get(label) ?? 0,
      share: ((summary.counts.get(label) ?? 0) / summary.total) * 100
    })
  );

  return (
    <section className="viz-panel surface-card" aria-labelledby="market-pulse-title">
      <div className="viz-panel-head">
        <div>
          <p className="viz-eyebrow">Escrow at a glance</p>
          <h2 id="market-pulse-title">Where the money is sitting.</h2>
        </div>
        <p className="viz-panel-note">
          {summary.tokenTasks > 0
            ? `${summary.tokenTasks} ERC-20 task${summary.tokenTasks === 1 ? "" : "s"} excluded from ETH totals.`
            : "Totals cover native ETH rewards still held in escrow."}
        </p>
      </div>

      {isLoading ? (
        <div className="viz-skeleton" aria-hidden="true">
          {[0, 1, 2, 3].map((key) => (
            <span key={key} />
          ))}
        </div>
      ) : (
        <>
          <dl className="viz-metrics">
            <Metric label="In escrow now">
              <CountUp value={summary.escrowedEth} decimals={2} suffix=" ETH" />
            </Metric>
            <Metric label="Open to claim">
              <CountUp value={summary.counts.get("Open") ?? 0} />
            </Metric>
            <Metric label="Awaiting review">
              <CountUp value={summary.counts.get("Submitted") ?? 0} />
            </Metric>
            <Metric label="In dispute" tone={(summary.counts.get("Disputed") ?? 0) > 0 ? "warn" : undefined}>
              <CountUp value={summary.counts.get("Disputed") ?? 0} />
            </Metric>
          </dl>

          <div className="viz-block">
            <p className="viz-block-label">Lifecycle spread</p>
            <div
              className="viz-bar"
              role="img"
              aria-label={segments
                .map((segment) => `${segment.label}: ${segment.count} of ${summary.total}`)
                .join(", ")}
            >
              {segments.map((segment) => (
                <span
                  key={segment.label}
                  className="viz-bar-segment"
                  style={{ width: `${segment.share}%`, background: STATUS_TONE[segment.label] }}
                />
              ))}
            </div>
            <ul className="viz-legend">
              {segments.map((segment) => (
                <li key={segment.label}>
                  <span className="viz-legend-dot" style={{ background: STATUS_TONE[segment.label] }} />
                  {segment.label}
                  <strong className="font-mono">{segment.count}</strong>
                </li>
              ))}
            </ul>
          </div>

          {summary.ladder.length > 0 ? (
            <div className="viz-block">
              <p className="viz-block-label">Largest live rewards</p>
              <ul className="viz-ladder">
                {summary.ladder.map((entry) => (
                  <li key={entry.id}>
                    <span className="viz-ladder-title">{entry.title}</span>
                    <span className="viz-ladder-track">
                      <span
                        className="viz-ladder-fill"
                        style={{
                          width: `${summary.peak > 0 ? Math.max(6, (entry.eth / summary.peak) * 100) : 0}%`,
                          background: STATUS_TONE[entry.status]
                        }}
                      />
                    </span>
                    <span className="viz-ladder-value font-mono">{trimEth(entry.eth)} ETH</span>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}
        </>
      )}
    </section>
  );
}

function Metric({
  label,
  children,
  tone
}: {
  label: string;
  children: React.ReactNode;
  tone?: "warn";
}) {
  return (
    <div className="viz-metric" data-tone={tone}>
      <dt>{label}</dt>
      <dd className="font-mono">{children}</dd>
    </div>
  );
}

function trimEth(value: number) {
  return value.toLocaleString("en-US", { maximumFractionDigits: 3 });
}
