# Contracts

This folder contains the v1 escrow contract.

Install Foundry, then add forge-std:

```bash
forge install foundry-rs/forge-std
```

Run tests from the repo root:

```bash
forge test
```

Deploy with:

```bash
ARBITRATOR=0xYourArbitrator forge script contracts/script/Deploy.s.sol --rpc-url $RPC_URL --broadcast
```

The deploy script writes the deployed address to `shared/addresses/<chain-id>.json`.
