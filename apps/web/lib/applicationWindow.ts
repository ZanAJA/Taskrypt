export function applicationWindowState({
  deadline,
  closedAt,
  status,
  now
}: {
  deadline?: bigint;
  closedAt?: number;
  status: string;
  now: bigint;
}) {
  if (!deadline) {
    return { label: "7-day interest window", isOpen: false };
  }
  if (closedAt || status !== "Open") {
    return { label: "Interest window ended", isOpen: false };
  }
  if (now === 0n) {
    return { label: "7-day interest window", isOpen: true };
  }
  if (now >= deadline) {
    return { label: "Interest window expired", isOpen: false };
  }

  return { label: `${formatRemaining(Number(deadline - now))} left`, isOpen: true };
}

export function formatRemaining(totalSeconds: number) {
  const days = Math.floor(totalSeconds / 86_400);
  const hours = Math.floor((totalSeconds % 86_400) / 3_600);
  const minutes = Math.floor((totalSeconds % 3_600) / 60);

  if (days > 0) return `${days}d ${hours}h`;
  if (hours > 0) return `${hours}h ${minutes}m`;
  return `${Math.max(minutes, 1)}m`;
}
