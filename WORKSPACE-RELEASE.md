# Taskrypt workspace release

## Available locally

- `/workspace`: overview, posted/applied/active/completed/disputed tasks, inbox, saved tasks, matching alerts, notifications, and profile editing.
- `/workspace/[id]`: applications and builder selection, participant-only messages, versioned submissions, revision feedback, milestone planning and approval, dispute evidence and decision history, and one review per participant after completion.
- `/builders/[id]`: public bio, skills, portfolio, completed preview work, ratings, and wallet explorer link.
- `/new`: preview creation saves into the shared server workspace; existing contract-funded posting remains separate when configured.
- `/activity`: confirmed contract-event reading with block pagination and filters, transaction confirmations and actual gas fees, ETH/ERC-20 balances and token decimals, wallet network switching, explorer links, and unavailable states.
- Persistent SQLite records and protected attachments on the local server. Attachments allow PDF, common images, text, Markdown, CSV, JSON; maximum 5 MB, forced download, no inline execution.
- Wallet-signature login with short-lived, single-use challenges. Linking a guest session migrates its work. Connecting a wallet in the header does not itself authenticate the private workspace; use Profile → Verify wallet identity.
- Mobile navigation includes Workspace; task results paginate in sets of 12.
- Existing durable indexer now exposes `GET /tasks?status=Open&before=123&limit=20&search=design` on its health port. Set the server-only `INDEXER_API_URL` to its trusted base URL to enable the indexed marketplace UI with search, status filters, and cursor pagination. It requires PostgreSQL and a running indexer. Search covers embedded metadata and wallet addresses; external IPFS document text is not yet full-text indexed. The Activity screen reads recent RPC events directly, not this database.
- Per-session mutation and upload limits, bounded request bodies, and a 50 MB per-owner attachment allowance. These local safeguards do not replace production edge abuse protection.

## Data and runtime

Use Node 24 (the workspace uses `node:sqlite`). Run `npm run dev:web` from the repository root. The existing app runs on port 3001.

Workspace data defaults to `apps/web/.taskrypt-data` when Next runs in that workspace. Set `TASKRYPT_DATA_DIR` to an absolute persistent private directory for deployment. Back up the SQLite database consistently with its WAL and keep attachments alongside it. Do not put this directory in `public`, source control, or a static deploy bundle.

Sessions use HTTP-only, same-site cookies. Production must terminate HTTPS at a trusted proxy and correctly set the forwarded protocol. Cookie deletion loses access to an unlinked guest workspace; link a wallet first. Profiles and briefs are public. Conversations, submissions, attachments, and evidence are limited to the poster and selected builder.

Notifications refresh while the workspace is open. Deadline reminders are generated on workspace reads; this is not an email/push service or background scheduler. Matching alerts compare ETH tasks only. No synthetic asset prices are displayed.

## Not production-complete

This is a functional local preview release, not an audited financial marketplace.

1. **Milestone payments:** the existing deployed-contract interface only supports one full payout. Workspace milestones track allocation and approval, but never transfer funds. Live partial payouts require a separately reviewed contract design, tests, audit, and user-signed deployment.
2. **Dispute resolution:** preview participants can open disputes and attach evidence. No preview arbitrator or fabricated ruling is provided. Existing on-chain arbitration remains separate; a real arbitrator and authorization policy must be selected before connecting the collaboration workspace to settlements.
3. **Live integration:** preview tasks are intentionally distinct from on-chain tasks. Mapping authenticated collaborators to indexed contract state and verifying all settlement events is still required before enabling live collaboration workflows.
4. **Production infrastructure:** persistent shared storage/database, backups, distributed quotas/edge rate limiting, malware scanning, observability, operational recovery, abuse reporting, moderation, and deployment configuration remain necessary. Local SQLite is not suitable for a stateless multi-instance host without an appropriate persistence architecture.
5. **Richer delivery previews:** repository/IPFS links and protected files are supported; embedded code/image/PDF previews and decentralized pinning are not implemented.
6. **Notifications:** email/push delivery, background deadline jobs, and indexed payment notifications are not yet connected.
7. **Network history:** RPC activity scans bounded 500-block windows. Indexed task browsing is wired behind `INDEXER_API_URL`; a live database/RPC-backed end-to-end test still requires a configured indexer. Historical event analytics remain separate work.
8. **Verification scope:** wallet signing is tested with generated local test keys. No real wallet transaction, token approval, deployment, or fund movement was performed. Cross-device, mobile viewport, load, and security penetration testing remain before release.

## Checks

Run `npm run lint:web`, `npm run build:web`, and `npm --workspace services/indexer run build`.

With the local server running, `node apps/web/scripts/test-workspace.mjs` checks the two-party application/delivery/review lifecycle, authorization boundaries, precise milestone budget limits, duplicate applications/reviews, private attachments, signature login, guest migration, and nonce replay denial. It creates synthetic local records and cleans its task and attachment data after success. If interrupted, `cleanup-workspace-test.mjs <exact generated task-or-attachment UUID>` refuses targets that are not marked synthetic QA tasks.
