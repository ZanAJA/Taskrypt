# Progress Report 5 - Decentralized Bounty Board

Prepared in English on 13 May 2026.

## Executive Summary

The current system is a decentralized bounty board where posters lock rewards in escrow, hunters claim or apply for work, and disputes are handled by a trusted arbitrator in v1. The frontend currently supports demo mode with realistic sample bounties while the deployed smart contract address is pending.

## Architecture

- Next.js frontend for browsing, wallet connection, bounty creation preview, detail pages, and actions.
- BountyBoard Solidity contract for escrow, status transitions, deadlines, payouts, refunds, applications, and disputes.
- TypeScript indexer with viem and Prisma for event backfill, checkpoints, and query-friendly data.
- IPFS metadata cache for bounty descriptions and submissions.
- Shared ABI and address folders to connect packages after deployment.

## Current Features

- Cyber Aurora dark-mode interface with dynamic aurora background.
- Mock/demo data fallback when no contract address is configured.
- Routes for board, detail page, and new bounty form.
- Contract ABI imported from shared artifacts.
- Smart contract supports ETH/ERC-20 bounties, approval-required claims, disputes, refunds, deadline handling, and arbitrator rotation.
- Indexer supports confirmed backfill, checkpointing, ordered event processing, health output, and IPFS hydration.

## Next Steps

1. Deploy BountyBoard.
2. Add the deployed address to apps/web/.env.local.
3. Configure the indexer with the same address and RPC URL.
4. Create a real test bounty and verify the full lifecycle.
5. Add end-to-end tests and deployment documentation.
