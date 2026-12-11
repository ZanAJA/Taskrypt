import type { BountyStatus } from "@/lib/bounties";

const styles: Record<BountyStatus, string> = {
  Open: "border-mint/40 bg-mint/15 text-mint badge-pulse-open",
  Claimed:
    "border-violet/45 bg-violet/15 text-violet shadow-[0_0_20px_rgba(181,108,255,0.2)]",
  Submitted:
    "border-blue/45 bg-blue/15 text-blue shadow-[0_0_20px_rgba(56,189,248,0.18)]",
  Paid:
    "border-mint/45 bg-mint/10 text-mint shadow-[0_0_20px_rgba(20,241,149,0.16)]",
  Disputed: "border-amber/45 bg-amber/15 text-amber badge-pulse-warn",
  Resolved:
    "border-violet/45 bg-violet/10 text-violet shadow-[0_0_20px_rgba(181,108,255,0.18)]",
  Refunded: "border-line bg-white/[0.04] text-ash"
};

const animatedStatuses = new Set<BountyStatus>([
  "Open",
  "Claimed",
  "Submitted",
  "Disputed"
]);

const baseClass = "status-badge inline-flex items-center rounded border px-2 py-1 text-xs font-semibold";

export function StatusBadge({ status }: { status: BountyStatus }) {
  const className = `${baseClass} ${styles[status]}`;
  return (
    <span className={className}>
      {animatedStatuses.has(status) ? (
        <span aria-hidden="true" className="badge-dot" />
      ) : null}
      {status}
    </span>
  );
}
