# Bounty State Machine

```mermaid
stateDiagram-v2
  [*] --> Open
  Open --> Claimed: claimBounty / acceptHunter
  Open --> Refunded: cancelOpen / reclaimExpired
  Claimed --> Submitted: submitWork
  Claimed --> Open: revokeStaleClaim
  Claimed --> Refunded: reclaimExpired
  Submitted --> Paid: approveSubmission
  Submitted --> Paid: forceClaim
  Submitted --> Disputed: raiseDispute
  Disputed --> Resolved: resolveDispute
  Disputed --> Resolved: resolveDisputeTimeout
```

## Timeout Rules

- If nobody submits work before `submissionDeadline`, the poster can reclaim the bounty (`reclaimExpired`, refund reason `Expired`).
- If a hunter claims but never submits within `claimGracePeriod`, the poster can reopen the bounty for someone else (`revokeStaleClaim`). The reward stays escrowed and the status returns to `Open`. This is the anti-griefing path against a hunter who claims and then ghosts.
- If the hunter submits work and the poster does not approve or dispute before `reviewDeadline`, the hunter can force payment (`forceClaim`).
- If either side disputes submitted work, the arbitrator resolves the payout (`resolveDispute`).
- If the arbitrator never resolves within `disputeTimeout`, either party can settle via `resolveDisputeTimeout`. Funds go to the party that did **not** raise the dispute, so the initiator bears the risk of arbitrator absence and frivolous escalation is discouraged.

## Refunds vs. Settlements

- A refund to the poster (`cancelOpen`, `reclaimExpired`, or a poster-favoring dispute outcome) is never fee-bearing.
- A payout to the hunter (`approveSubmission`, `forceClaim`, or a hunter-favoring dispute outcome) is settled net of the protocol fee (`feeBps`, capped at `MAX_FEE_BPS`), with the fee skimmed to `feeRecipient` and a `FeeCollected` event emitted.
