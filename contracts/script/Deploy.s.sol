// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

import { Script } from "forge-std/Script.sol";
import { BountyBoard } from "../src/BountyBoard.sol";

contract Deploy is Script {
  function run() external returns (BountyBoard board) {
    address arbitrator = vm.envAddress("ARBITRATOR");
    uint256 reviewPeriod = vm.envOr("REVIEW_PERIOD", uint256(3 days));
    uint256 disputeTimeout = vm.envOr("DISPUTE_TIMEOUT", uint256(30 days));
    uint256 claimGracePeriod = vm.envOr("CLAIM_GRACE_PERIOD", uint256(7 days));

    vm.startBroadcast();
    board = new BountyBoard(arbitrator, reviewPeriod, disputeTimeout, claimGracePeriod);
    vm.stopBroadcast();

    string memory deployment = "deployment";
    vm.serializeUint(deployment, "chainId", block.chainid);
    string memory json = vm.serializeAddress(deployment, "BountyBoard", address(board));
    vm.writeJson(json, string.concat("shared/addresses/", vm.toString(block.chainid), ".json"));
  }
}
