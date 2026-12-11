# Decentralized Bounty Board

A portfolio-ready starter for a decentralized bounty board: posters lock rewards in escrow, hunters submit work, and disputes are resolved through a trusted arbitrator in v1.

## Stack

- Solidity + Foundry for the escrow contract and state transition tests
- Next.js + TypeScript + Tailwind for the bounty board frontend
- Node.js + TypeScript + viem for the event indexer
- Postgres + Prisma for fast search and profile data
- IPFS for bounty metadata, submissions, and dispute evidence

## Project Layout

```text
contracts/          Solidity contracts, tests, and deploy scripts
apps/web/           Next.js frontend
services/indexer/   Event indexer and Prisma schema
docs/               Architecture notes and state machine docs
shared/             Shared addresses, ABIs, and generated artifacts
```

## Local Setup

Install JavaScript dependencies:

```bash
npm install
```

Run contract tests after installing Foundry and forge-std:

```bash
forge test
```

Refresh the shared ABI after a contract build:

```bash
forge build
npm run export:abi
```

Run the frontend:

```bash
npm run dev:web
```

Run the indexer:

```bash
npm run dev:indexer
```

Indexer environment variables:

```text
RPC_URL=...
BOUNTY_BOARD_ADDRESS=...
START_BLOCK=0
CONFIRMATION_BLOCKS=5
MAX_BLOCK_RANGE=500
HEALTH_PORT=8080
IPFS_GATEWAY_URL=https://ipfs.io/ipfs/
```

Hydrate IPFS metadata cache:

```bash
npm --workspace services/indexer run ipfs:hydrate
```

Common task aliases:

```bash
make test
make dev
make abi
```

## MVP Scope

The v1 contract supports ETH and ERC-20 bounties, one hunter per bounty, one submission, a review timeout, poster refunds after missed submission deadlines, and arbitrator-controlled dispute resolution.

The v2 roadmap includes juror pools, reputation, gasless transactions, richer search, and DAO treasury integrations.

## Hardening Beyond MVP

The contract also includes several robustness and economic features layered on top of the core flow:

- **Stale-claim recovery** (`revokeStaleClaim`): if a hunter claims a bounty but never submits within `claimGracePeriod`, the poster can reopen it for another hunter without losing the escrow.
- **Symmetric dispute timeout** (`resolveDisputeTimeout`): if the arbitrator goes missing, either party can settle after `disputeTimeout`; funds go to whoever did not initiate the dispute.
- **Protocol fee** (`setFee`): an owner-configurable fee in basis points (capped at `MAX_FEE_BPS`) is skimmed from hunter payouts only; refunds are never charged.
- **Editable metadata** (`updateMetadata`) while a bounty is still `Open`, and **paginated reads** (`getBountiesPage`) for frontends and indexers.
- **Indexer-friendly events**: `BountyCreated` carries `requiresApproval`, `BountyRefunded` carries a `Cancelled`/`Expired` reason, plus `ClaimRevoked`, `MetadataUpdated`, `FeeUpdated`, and `FeeCollected`.

The contract constructor takes a fourth argument, `initialClaimGracePeriod`; the deploy script reads it from the `CLAIM_GRACE_PERIOD` env var (default 7 days).
