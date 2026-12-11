import type { Abi, Address } from "viem";
import artifact from "./BountyBoard.json";

const rawAddress = process.env.NEXT_PUBLIC_BOUNTY_BOARD_ADDRESS ?? "";

export const bountyBoardAbi = (artifact as { abi: Abi }).abi;

export const bountyBoardAddress = (
  rawAddress && rawAddress.startsWith("0x") ? rawAddress : "0x0000000000000000000000000000000000000000"
) as Address;

export const hasContractAddress =
  rawAddress.length > 0 && rawAddress !== "0x0000000000000000000000000000000000000000";

export const STATUS_LABELS = [
  "Open",
  "Claimed",
  "Submitted",
  "Paid",
  "Disputed",
  "Resolved",
  "Refunded"
] as const;

export type BountyStatus = (typeof STATUS_LABELS)[number];

export function statusFromNumber(value: number | bigint): BountyStatus {
  const idx = typeof value === "bigint" ? Number(value) : value;
  return STATUS_LABELS[idx] ?? "Open";
}

export type OnChainBounty = {
  poster: Address;
  hunter: Address;
  token: Address;
  amount: bigint;
  submissionDeadline: bigint;
  reviewDeadline: bigint;
  claimedAt: bigint;
  disputeRaisedAt: bigint;
  disputeRaisedBy: Address;
  submissionHash: `0x${string}`;
  status: number;
  metadataURI: string;
  requiresApproval: boolean;
};
