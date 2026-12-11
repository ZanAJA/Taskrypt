"use client";

import { useMemo } from "react";
import type { UiBounty } from "@/hooks/useBounties";

type Milestone = {
  label: string;
  at: bigint;
  tone: "claim" | "submit" | "review" | "dispute";
};

const TONE_LABEL: Record<Milestone["tone"], string> = {
  claim: "Work started",
  submit: "Submission window closes",
  review: "Review window closes",
  dispute: "Dispute opened"
};

const STAMP = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  hour: "numeric",
  minute: "2-digit",
  timeZone: "UTC"
});

/**
 * Places a task's escrow deadlines on a shared time axis so the gap between
 * "submission due" and "review due" is legible at a glance. Rendered without a
 * live marker until the parent has resolved a client-side clock, to keep the
 * server and client markup identical.
 */
export function EscrowTimeline({ bounty, now }: { bounty: UiBounty; now: bigint }) {
  const model = useMemo(() => {
    const milestones: Milestone[] = [];
    if (bounty.claimedAt > 0n) milestones.push({ label: "Claimed", at: bounty.claimedAt, tone: "claim" });
    if (bounty.disputeRaisedAt > 0n)
      milestones.push({ label: "Disputed", at: bounty.disputeRaisedAt, tone: "dispute" });
    if (bounty.submissionDeadline > 0n)
      milestones.push({ label: "Submission due", at: bounty.submissionDeadline, tone: "submit" });
    if (bounty.reviewDeadline > 0n)
      milestones.push({ label: "Review due", at: bounty.reviewDeadline, tone: "review" });

    milestones.sort((a, b) => Number(a.at - b.at));
    if (milestones.length < 2) return null;

    const stamps = milestones.map((milestone) => milestone.at);
    if (now > 0n) stamps.push(now);
    const min = stamps.reduce((low, value) => (value < low ? value : low), stamps[0]);
    const max = stamps.reduce((high, value) => (value > high ? value : high), stamps[0]);
    const span = max - min;
    if (span <= 0n) return null;

    const position = (at: bigint) => Number(((at - min) * 1000n) / span) / 10;

    return {
      milestones: milestones.map((milestone) => ({ ...milestone, left: position(milestone.at) })),
      nowLeft: now > 0n ? position(now) : null,
      elapsed: now > 0n ? Math.min(100, Math.max(0, position(now))) : 0
    };
  }, [bounty.claimedAt, bounty.disputeRaisedAt, bounty.reviewDeadline, bounty.submissionDeadline, now]);

  if (!model) return null;

  return (
    <div className="viz-timeline">
      <p className="viz-block-label">Escrow timeline</p>
      <div className="viz-timeline-track">
        <span className="viz-timeline-elapsed" style={{ width: `${model.elapsed}%` }} />
        {model.milestones.map((milestone) => (
          <span
            key={milestone.label}
            className={`viz-timeline-tick is-${milestone.tone}`}
            style={{ left: `${milestone.left}%` }}
            title={`${TONE_LABEL[milestone.tone]} — ${STAMP.format(new Date(Number(milestone.at) * 1000))} UTC`}
          />
        ))}
        {model.nowLeft !== null ? (
          <span className="viz-timeline-now" style={{ left: `${Math.min(100, Math.max(0, model.nowLeft))}%` }}>
            <span>now</span>
          </span>
        ) : null}
      </div>
      <ul className="viz-timeline-legend">
        {model.milestones.map((milestone) => (
          <li key={milestone.label}>
            <span className={`viz-legend-dot is-${milestone.tone}`} />
            <span>{milestone.label}</span>
            <time className="font-mono" dateTime={new Date(Number(milestone.at) * 1000).toISOString()}>
              {STAMP.format(new Date(Number(milestone.at) * 1000))} UTC
            </time>
          </li>
        ))}
      </ul>
    </div>
  );
}
