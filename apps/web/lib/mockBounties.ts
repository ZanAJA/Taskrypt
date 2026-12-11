import { parseEther, type Address } from "viem";
import { statusFromNumber, type OnChainBounty } from "./contract";

const ZERO_ADDRESS = "0x0000000000000000000000000000000000000000" as Address;
const POSTER_ONE = "0x8b7e3F18227c71b0E7aB7dF2aC2d4bA96d68F4a1" as Address;
const POSTER_TWO = "0x52A02d6B5b7DeC3f2a1C2760d2E7b0E6c479C837" as Address;
const HUNTER_ONE = "0x1A7b1f622AD9e5bB9b38E5d2C0cE78BC4c7B3E2D" as Address;
const HUNTER_TWO = "0x9741c0d0b42F9f8f1C56D51A33B676e9f6e72E2A" as Address;
const SUBMISSION_HASH =
  "0xa6f0a0a5f1dbb2b54cf8c0eb0d50f5f70fe377022e68fd8253a826d77eecb6ad" as const;
const EMPTY_HASH =
  "0x0000000000000000000000000000000000000000000000000000000000000000" as const;

export type MockBounty = OnChainBounty & {
  id: number;
  statusLabel: ReturnType<typeof statusFromNumber>;
};

export const mockBounties: MockBounty[] = [
  createMockBounty({
    id: 4,
    poster: POSTER_ONE,
    amount: parseEther("2.4"),
    submissionDeadline: "2027-02-18T16:00:00Z",
    status: 0,
    metadata: {
      title: "Wallet connection modal hardening",
      category: "Frontend",
      description:
        "Fix the duplicated wallet modal flow, tighten loading states, and make the connect path feel calm on mobile."
    }
  }),
  createMockBounty({
    id: 3,
    poster: POSTER_TWO,
    hunter: HUNTER_ONE,
    amount: parseEther("1.25"),
    submissionDeadline: "2027-02-04T18:00:00Z",
    reviewDeadline: "2027-02-07T18:00:00Z",
    submissionHash: SUBMISSION_HASH,
    status: 2,
    requiresApproval: true,
    metadata: {
      title: "Indexer backfill and checkpoint pass",
      category: "Indexer",
      description:
        "Add ordered backfill, confirmation lag, and a durable checkpoint so restarted workers do not miss logs."
    }
  }),
  createMockBounty({
    id: 2,
    poster: POSTER_ONE,
    hunter: HUNTER_TWO,
    amount: parseEther("0.9"),
    submissionDeadline: "2027-01-29T13:00:00Z",
    reviewDeadline: "2027-02-01T13:00:00Z",
    submissionHash: SUBMISSION_HASH,
    status: 4,
    metadata: {
      title: "Escrow payout edge-case review",
      category: "Security",
      description:
        "Review smart contracts across force-claim, refund, and dispute paths for deadline griefing and token-transfer accounting edge cases."
    }
  }),
  createMockBounty({
    id: 1,
    poster: POSTER_TWO,
    hunter: HUNTER_ONE,
    amount: parseEther("0.65"),
    submissionDeadline: "2027-02-12T09:00:00Z",
    status: 1,
    requiresApproval: true,
    metadata: {
      title: "IPFS metadata renderer",
      category: "Data",
      description:
        "Hydrate title, description, tags, and contact fields from metadata URIs with resilient loading and empty states."
    }
  }),
  createMockBounty({
    id: 0,
    poster: POSTER_ONE,
    amount: parseEther("0.35"),
    submissionDeadline: "2027-02-22T21:00:00Z",
    status: 0,
    metadata: {
      title: "Aurora theme accessibility polish",
      category: "Design",
      description:
        "Tune secondary text, status colors, hover states, and row density while preserving the Cyber Aurora glow."
    }
  })
];

function createMockBounty({
  id,
  poster,
  hunter = ZERO_ADDRESS,
  amount,
  submissionDeadline,
  reviewDeadline,
  submissionHash = EMPTY_HASH,
  status,
  requiresApproval = false,
  metadata
}: {
  id: number;
  poster: Address;
  hunter?: Address;
  amount: bigint;
  submissionDeadline: string;
  reviewDeadline?: string;
  submissionHash?: typeof EMPTY_HASH | typeof SUBMISSION_HASH;
  status: number;
  requiresApproval?: boolean;
  metadata: { title: string; description: string; category: string };
}): MockBounty {
  return {
    id,
    poster,
    hunter,
    token: ZERO_ADDRESS,
    amount,
    submissionDeadline: toUnix(submissionDeadline),
    reviewDeadline: reviewDeadline ? toUnix(reviewDeadline) : 0n,
    claimedAt: hunter===ZERO_ADDRESS?0n:toUnix(submissionDeadline)-6n*86400n,
    disputeRaisedAt: status===4?toUnix(reviewDeadline||submissionDeadline)-86400n:0n,
    disputeRaisedBy: status===4?poster:ZERO_ADDRESS,
    submissionHash,
    status,
    statusLabel: statusFromNumber(status),
    metadataURI: metadataUri(metadata),
    requiresApproval
  };
}

function toUnix(value: string) {
  return BigInt(Math.floor(new Date(value).getTime() / 1000));
}

function metadataUri(value: { title: string; description: string; category: string }) {
  return `data:application/json,${encodeURIComponent(JSON.stringify(value))}`;
}
