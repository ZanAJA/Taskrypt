# Architecture

The contract is the source of truth for money and state. Human-readable content lives off-chain and is pinned to IPFS. The indexer listens to contract events and writes query-friendly rows to Postgres.

```mermaid
flowchart LR
  Poster["Poster"] --> Web["Next.js frontend"]
  Hunter["Hunter"] --> Web
  Web --> IPFS["IPFS metadata and files"]
  Web --> Contract["BountyBoard contract"]
  Contract --> Events["Contract events"]
  Events --> Indexer["TypeScript indexer"]
  Indexer --> Postgres["Postgres"]
  Postgres --> Web
  Arbitrator["Arbitrator"] --> Web
```

## Why This Split

The blockchain handles escrow, access control, deadlines, and final settlement. IPFS keeps large descriptions and deliverables cheap. Postgres makes filtering, search, profiles, and dashboard views fast.
