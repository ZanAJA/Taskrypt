import { Prisma, PrismaClient } from "@prisma/client";
import type { Address, Hex } from "viem";

export const prisma = new PrismaClient();

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000";

type StoreTx = Prisma.TransactionClient;

type BountyPatch = {
  hunter?: Address;
  requiresApproval?: boolean;
  submissionHash?: Hex;
  reviewDeadline?: bigint;
  metadataURI?: string;
};

export type BountyBoardEvent = {
  eventName:
    | "BountyCreated"
    | "BountyClaimed"
    | "ClaimRevoked"
    | "WorkSubmitted"
    | "BountyPaid"
    | "DisputeRaised"
    | "DisputeResolved"
    | "BountyRefunded"
    | "BountyApplicationSubmitted"
    | "BountyHunterAccepted"
    | "BountyClaimApprovalSet"
    | "MetadataUpdated"
    | "FeeUpdated"
    | "FeeCollected"
    | "OwnershipTransferStarted"
    | "OwnershipTransferred"
    | "ArbitratorTransferStarted"
    | "ArbitratorTransferred";
  args: Record<string, unknown>;
  blockNumber: bigint | null;
  transactionHash: Hex | null;
  logIndex: number | null;
};

export function checkpointId(contractAddress: Address) {
  return `${contractAddress.toLowerCase()}:events`;
}

export async function getCheckpoint(contractAddress: Address) {
  const checkpoint = await prisma.checkpoint.findUnique({
    where: { id: checkpointId(contractAddress) }
  });
  return checkpoint?.lastProcessedBlock ?? null;
}

export async function updateCheckpoint(tx: StoreTx, contractAddress: Address, blockNumber: bigint) {
  await tx.checkpoint.upsert({
    where: { id: checkpointId(contractAddress) },
    update: { lastProcessedBlock: blockNumber },
    create: {
      id: checkpointId(contractAddress),
      contractAddress,
      lastProcessedBlock: blockNumber
    }
  });
}

export async function processBountyBoardLogs(
  logs: BountyBoardEvent[],
  contractAddress: Address,
  checkpointBlock: bigint
) {
  const logsByBlock = groupLogsByBlock(logs);

  for (const [block, blockLogs] of logsByBlock) {
    await prisma.$transaction(async (tx: StoreTx) => {
      for (const log of blockLogs) {
        await applyBountyBoardLog(tx, log, block);
      }
      await updateCheckpoint(tx, contractAddress, block);
    });
  }

  const lastLogBlock = logsByBlock.at(-1)?.[0] ?? null;
  if (lastLogBlock === null || lastLogBlock < checkpointBlock) {
    await prisma.$transaction((tx: StoreTx) =>
      updateCheckpoint(tx, contractAddress, checkpointBlock)
    );
  }
}

function groupLogsByBlock(logs: BountyBoardEvent[]) {
  const sorted = [...logs].sort((a, b) => {
    const blockDiff = Number((a.blockNumber ?? 0n) - (b.blockNumber ?? 0n));
    if (blockDiff !== 0) return blockDiff;
    return (a.logIndex ?? 0) - (b.logIndex ?? 0);
  });

  const groups: Array<[bigint, BountyBoardEvent[]]> = [];
  for (const log of sorted) {
    const block = log.blockNumber ?? 0n;
    const last = groups.at(-1);
    if (last && last[0] === block) {
      last[1].push(log);
    } else {
      groups.push([block, [log]]);
    }
  }
  return groups;
}

async function applyBountyBoardLog(tx: StoreTx, log: BountyBoardEvent, blockNumber: bigint) {
  if (log.eventName === "BountyCreated") {
    await upsertCreatedBounty(tx, {
      id: toBigInt(log.args.id),
      poster: toAddress(log.args.poster),
      token: toAddress(log.args.token),
      amount: toBigInt(log.args.amount),
      submissionDeadline: toBigInt(log.args.submissionDeadline),
      metadataURI: String(log.args.metadataURI ?? ""),
      requiresApproval: Boolean(log.args.requiresApproval),
      blockNumber
    });
    return;
  }

  if (log.eventName === "ClaimRevoked") {
    // Hunter ghosted; bounty returns to Open and is claimable again.
    await upsertBountyStatus(tx, toBigInt(log.args.id), "Open", blockNumber, {
      hunter: ZERO_ADDRESS as Address
    });
    return;
  }

  if (log.eventName === "MetadataUpdated") {
    await upsertBountyStatus(tx, toBigInt(log.args.id), "Open", blockNumber, {
      metadataURI: String(log.args.metadataURI ?? "")
    });
    return;
  }

  if (log.eventName === "BountyClaimed" || log.eventName === "BountyHunterAccepted") {
    const bountyId = toBigInt(log.args.id);
    const hunter = toAddress(log.args.hunter);
    await upsertBountyStatus(tx, bountyId, "Claimed", blockNumber, { hunter });
    if (log.eventName === "BountyHunterAccepted") {
      await tx.application.updateMany({
        where: { bountyId, hunter },
        data: { status: "Accepted" }
      });
    }
    return;
  }

  if (log.eventName === "BountyApplicationSubmitted") {
    const bountyId = toBigInt(log.args.id);
    const hunter = toAddress(log.args.hunter);
    const id = `${bountyId.toString()}-${hunter.toLowerCase()}`;
    await tx.application.upsert({
      where: { id },
      update: { status: "Pending" },
      create: { id, bountyId, hunter, status: "Pending" }
    });
    return;
  }

  if (log.eventName === "WorkSubmitted") {
    await upsertBountyStatus(tx, toBigInt(log.args.id), "Submitted", blockNumber, {
      hunter: toAddress(log.args.hunter),
      submissionHash: toHex(log.args.submissionHash),
      reviewDeadline: toBigInt(log.args.reviewDeadline)
    });
    return;
  }

  if (log.eventName === "BountyPaid") {
    await upsertBountyStatus(tx, toBigInt(log.args.id), "Paid", blockNumber);
    return;
  }

  if (log.eventName === "BountyClaimApprovalSet") {
    await upsertBountyStatus(tx, toBigInt(log.args.id), "Open", blockNumber, {
      requiresApproval: Boolean(log.args.requiresApproval)
    });
    return;
  }

  if (log.eventName === "DisputeRaised") {
    const id = disputeId(log);
    await tx.dispute.upsert({
      where: { id },
      update: {
        bountyId: toBigInt(log.args.id),
        raisedBy: toAddress(log.args.raisedBy),
        status: "Open"
      },
      create: {
        id,
        bountyId: toBigInt(log.args.id),
        raisedBy: toAddress(log.args.raisedBy),
        status: "Open"
      }
    });
    await upsertBountyStatus(tx, toBigInt(log.args.id), "Disputed", blockNumber);
    return;
  }

  if (log.eventName === "DisputeResolved") {
    await tx.dispute.updateMany({
      where: { bountyId: toBigInt(log.args.id), status: "Open" },
      data: { winner: toAddress(log.args.winner), status: "Resolved" }
    });
    await upsertBountyStatus(tx, toBigInt(log.args.id), "Resolved", blockNumber);
    return;
  }

  if (log.eventName === "BountyRefunded") {
    await upsertBountyStatus(tx, toBigInt(log.args.id), "Refunded", blockNumber);
  }
}

async function upsertCreatedBounty(
  tx: StoreTx,
  input: {
    id: bigint;
    poster: Address;
    token: Address;
    amount: bigint;
    submissionDeadline: bigint;
    metadataURI: string;
    requiresApproval: boolean;
    blockNumber: bigint;
  }
) {
  await tx.bounty.upsert({
    where: { id: input.id },
    update: {
      poster: input.poster,
      token: input.token,
      amount: input.amount.toString(),
      metadataURI: input.metadataURI,
      requiresApproval: input.requiresApproval,
      submissionDeadline: input.submissionDeadline,
      createdAtBlock: input.blockNumber,
      status: "Open"
    },
    create: {
      id: input.id,
      poster: input.poster,
      token: input.token,
      amount: input.amount.toString(),
      metadataURI: input.metadataURI,
      requiresApproval: input.requiresApproval,
      submissionDeadline: input.submissionDeadline,
      createdAtBlock: input.blockNumber,
      status: "Open"
    }
  });
}

async function upsertBountyStatus(
  tx: StoreTx,
  id: bigint,
  status: string,
  blockNumber: bigint,
  data: BountyPatch = {}
) {
  await tx.bounty.upsert({
    where: { id },
    update: {
      status,
      ...data
    },
    create: {
      id,
      poster: ZERO_ADDRESS,
      token: ZERO_ADDRESS,
      amount: "0",
      metadataURI: "",
      requiresApproval: false,
      submissionDeadline: 0n,
      createdAtBlock: blockNumber,
      status,
      ...data
    }
  });
}

function disputeId(log: BountyBoardEvent) {
  return `${log.transactionHash ?? "pending"}-${log.logIndex ?? 0}`;
}

function toBigInt(value: unknown) {
  if (typeof value === "bigint") return value;
  if (typeof value === "number" || typeof value === "string") return BigInt(value);
  throw new Error(`Expected bigint-compatible value, got ${String(value)}`);
}

function toAddress(value: unknown) {
  if (typeof value === "string") return value as Address;
  throw new Error(`Expected address, got ${String(value)}`);
}

function toHex(value: unknown) {
  if (typeof value === "string") return value as Hex;
  throw new Error(`Expected hex value, got ${String(value)}`);
}
